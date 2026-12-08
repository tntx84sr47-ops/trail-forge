/* LEAD S-455f725: offline save slots. Two solo worlds with their own saves (a marker in the bag), "My worlds" lists both, Play switches,
   Delete asks and removes one, and with 5 kept the 6th asks which to replace. Real taps at 956x440, no server needed (offline). */
import { test, expect, chromium, type Page } from '@playwright/test';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const QUERY = '?title=1&gpu=1&world=auto';

test('LEAD solo slots: two offline worlds keep their own saves; the 6th asks which to replace @956x440', async () => {
  test.setTimeout(480_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  const cdp = await ctx.newCDPSession(page);
  const press = async (sel: string) => {
    await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
    await page.waitForTimeout(80);
    await tap(cdp, await centerOf(page, sel));
    await page.waitForTimeout(150);
  };
  const inGame = async (p: Page) => {
    await p.waitForFunction(() => !!(window as any).__tf?.state?.inventory, null, { timeout: 150_000 });
    await p.waitForTimeout(1500); // the save loads right after the game object exists
  };
  const wood = (p: Page) => p.evaluate(() => (window as any).__tf.state.inventory.find((i: any) => i.id === 'wood')?.qty ?? 0);
  const setWood = async (p: Page, n: number) => {
    await p.evaluate((n) => { const t = (window as any).__tf; const r = t.state.inventory.find((i: any) => i.id === 'wood'); if (r) r.qty = n; else t.state.inventory.push({ id: 'wood', qty: n }); }, n);
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); // the same flush the phone does when the app goes to the background
    await p.waitForTimeout(1500);
  };
  const title = async () => {
    await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#st-new', { state: 'visible', timeout: 90_000 });
  };
  const newSolo = async (name: string) => {
    await press('#st-new');
    await page.waitForSelector('#wd-name');
    await page.fill('#wd-name', name);
    await press('#wd-offline');
  };
  const slots = () => page.evaluate(() => JSON.parse(localStorage.getItem('tf.solo.slots') ?? '[]') as { id: string; name: string; v: number }[]);

  // profile + the first offline world
  await press('#st-new');
  await press('[data-preset="dad"]');
  await press('#age-ok');
  await press('#cr-save');
  await page.waitForSelector('#wd-name');
  await page.fill('#wd-name', 'Camp A');
  await press('#wd-offline');
  await inGame(page);
  await setWood(page, 77);
  expect((await slots()).map((s) => s.name)).toEqual(['Camp A']);

  // a second offline world: a fresh game, NOT the old save
  await title();
  expect(await page.locator('#st-worlds').count(), 'one world: no "My worlds" yet').toBe(0);
  await newSolo('Camp B');
  await inGame(page);
  expect(await wood(page), 'the new offline world starts fresh').not.toBe(77);
  await setWood(page, 55);
  expect((await slots()).map((s) => s.name).sort()).toEqual(['Camp A', 'Camp B']);

  // My worlds lists both; Play switches to the other save
  await title();
  expect(await page.locator('#st-worlds').textContent()).toMatch(/\(2\)/);
  await press('#st-worlds');
  await page.waitForSelector('.st-wrow');
  expect(await page.locator('.st-wrow').count()).toBe(2);
  await page.screenshot({ path: 'docs/shots/lead-solo-slots-list-956x440.png' });
  const idA = (await slots()).find((s) => s.name === 'Camp A')!.id;
  const idB = (await slots()).find((s) => s.name === 'Camp B')!.id;
  await press(`#wd-play-${idA}`);
  await inGame(page);
  expect(await wood(page), "Camp A keeps its own save").toBe(77);

  // Continue opens the one played last
  await title();
  await press('#st-continue');
  await inGame(page);
  expect(await wood(page)).toBe(77);

  // Delete asks first and removes exactly one
  await title();
  await press('#st-worlds');
  await press(`#wd-rm-${idB}`);
  await page.waitForSelector('#wd-replace-ok');
  expect(await page.locator('#wd-replace-ok').textContent()).toContain('Camp B');
  await press('#wd-replace-cancel');
  expect((await slots()).length, 'Cancel keeps it').toBe(2);
  await press(`#wd-rm-${idB}`);
  await press('#wd-replace-ok');
  await page.waitForTimeout(600);
  expect((await slots()).map((s) => s.name)).toEqual(['Camp A']);

  // 5 kept: the 6th asks which to replace, nothing pre-selected
  await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('tf.solo.slots') ?? '[]');
    for (let i = 1; i <= 4; i++) l.push({ id: 'old' + i, name: 'Old camp ' + i, v: 2, last: 1000 * i });
    localStorage.setItem('tf.solo.slots', JSON.stringify(l));
  });
  await title();
  await press('#st-new');
  await page.waitForSelector('#wd-name');
  await page.fill('#wd-name', 'Camp F');
  await press('#wd-offline');
  await page.waitForSelector('#wd-replace-ok');
  expect(await page.locator('#wd-replace-ok').isDisabled()).toBe(true);
  expect(await page.locator('.st-wrow.pick').count()).toBe(5);
  await page.screenshot({ path: 'docs/shots/lead-solo-slots-replace-956x440.png' });
  await press('#wd-pick-old1');
  await press('#wd-replace-ok');
  await inGame(page);
  const names = (await slots()).map((s) => s.name).sort();
  expect(names).toEqual(['Camp A', 'Camp F', 'Old camp 2', 'Old camp 3', 'Old camp 4']);
  // Camp A was never touched by any of this
  await title();
  await press('#st-worlds');
  await press(`#wd-play-${idA}`);
  await inGame(page);
  expect(await wood(page)).toBe(77);
  await browser.close();
});
