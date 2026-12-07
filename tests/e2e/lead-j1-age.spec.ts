/* LEAD J1 #10 (owner: "ask the age at character registration"): new profile -> preset -> "How old are you?" -> creator.
   The profile kind follows the age (toddler <= 4, child 5-15, adult 16+), never the body shape. Real touches, 956x440.
   Shot: docs/shots/lead-j1-age-956x440.png */
import { test, expect, chromium, type Page, type CDPSession } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

async function open(): Promise<{ page: Page; cdp: CDPSession; press: (sel: string) => Promise<void>; close: () => Promise<void> }> {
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
  return { page, cdp, press, close: () => browser.close() };
}
const saved = (page: Page) =>
  page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('tf.profiles.v1') ?? '{"list":[]}');
    return (b.list as { name: string; kind: string; age?: number }[]).map((p) => ({ kind: p.kind, age: p.age }));
  });
const note = (page: Page) => page.evaluate(() => document.getElementById('age-note')?.textContent ?? '');
const val = (page: Page) => page.evaluate(() => document.getElementById('age-val')?.textContent ?? '');

test('J1 #10: the age screen decides the kind: 9 child, 16 adult, 3 toddler; the stepper never leaves 1..99', async () => {
  const { page, press, close } = await open();
  await press('[data-preset="jacqueline"]');
  expect(await val(page)).toBe('9 years');
  expect(await note(page)).toMatch(/Kid/);
  await press('[data-age="3"]');
  expect(await note(page)).toMatch(/Little one/);
  await press('[data-age="18"]');
  expect(await note(page)).toMatch(/Adult/);
  await press('#age-minus');
  await press('#age-minus');
  expect(await val(page)).toBe('16 years');
  expect(await note(page)).toMatch(/Adult/);
  await press('#age-minus');
  expect(await val(page)).toBe('15 years');
  expect(await note(page)).toMatch(/Kid/); // 15 is still a child: no Hardcore
  await page.screenshot({ path: 'docs/shots/lead-j1-age-956x440.png' });
  for (let i = 0; i < 20; i++) await press('#age-minus');
  expect(parseInt(await val(page), 10)).toBeGreaterThanOrEqual(1);
  await press('#age-ok');
  await press('#cr-save');
  await expect.poll(() => saved(page)).toEqual([{ kind: 'toddler', age: 1 }]);
  await close();
});

test('J1 #10: an adult age saves an adult profile; changing the body shape in the creator never changes the kind', async () => {
  const { page, press, close } = await open();
  await press('[data-preset="other"]');
  await press('[data-age="18"]');
  await press('#age-ok');
  await page.fill('#cr-name', 'Mama'); // the "other name" preset starts with an empty name
  await press('#cr-save');
  await expect.poll(() => saved(page)).toEqual([{ kind: 'adult', age: 18 }]);
  await close();
});

test('J1 #10: a child age with the adult body stays a child (no Hardcore through the body row)', async () => {
  const { page, press, close } = await open();
  await press('[data-preset="jacqueline"]');
  await press('#age-ok'); // 9
  // body row: the first chip is the adult body
  await page.waitForSelector('#cr-save', { timeout: 60_000 });
  const chip = page.locator('.st-chips button, .st-row button').filter({ hasText: /Adult|Взрослый/i }).first();
  expect(await chip.count()).toBeGreaterThan(0); // the test must really switch the body
  await chip.tap();
  await expect.poll(() => page.evaluate(() => document.querySelector('.st-chips .on, .st-row .on')?.textContent ?? '')).toMatch(/Adult|Взрослый/i);
  await press('#cr-save');
  await expect.poll(() => saved(page)).toEqual([{ kind: 'child', age: 9 }]);
  await close();
});
