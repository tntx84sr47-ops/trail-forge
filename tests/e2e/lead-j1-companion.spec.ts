/* LEAD J1 start screen: the new-world screen asks "Bring a companion?" (default: No). Play offline with the default
   starts solo (Jacqueline absent); "Yes" keeps her. Real touches at 956x440. Shot: docs/shots/lead-j1-companion-956x440.png */
import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function run(yes: boolean, shot?: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const press = async (sel: string) => {
    await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
    await tap(cdp, await centerOf(page, sel), 80);
    await page.waitForTimeout(250);
  };
  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  await press('#st-new');
  await press('[data-preset="dad"]');
  await press('#age-ok');
  await press('#cr-save');
  await page.waitForSelector('[data-comp]', { timeout: 60_000 });
  const on = await page.evaluate(() => (document.querySelector('[data-comp].on') as HTMLElement).dataset.comp);
  expect(on).toBe('0'); // default: No
  if (yes) await press('[data-comp="1"]');
  if (shot) await page.screenshot({ path: shot });
  await press('#wd-offline');
  await page.waitForFunction(() => !!(window as any).__tf?.state?.player, null, { timeout: 150_000 });
  await page.waitForTimeout(2500);
  const present = await page.evaluate(() => (window as any).__tf.state.companions.jacqueline.present);
  await browser.close();
  return present;
}

test('J1 start: default "No companion" → solo world (she is absent)', async () => {
  expect(await run(false, 'docs/shots/lead-j1-companion-956x440.png')).toBe(false);
});
test('J1 start: "Yes" keeps Jacqueline', async () => {
  expect(await run(true)).not.toBe(false);
});
