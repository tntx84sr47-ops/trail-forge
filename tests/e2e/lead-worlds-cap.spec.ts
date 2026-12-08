/* LEAD S-b6a5199 (owner): a family keeps up to 5 worlds; the 6th asks which old world to replace (explicit choice + confirm, never automatic).
   Real taps at 956x440 against the real room server (`npm run build:server` first). The first world is created through the UI (this phone is
   its host), four more are remembered on the list; creating another must show the replace screen, Cancel keeps everything, and replacing the
   REAL world deletes it on the server and makes the new one (v2 by default with `?world=auto`). */
import { test, expect, chromium, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3883;
const QUERY = `?title=1&gpu=1&world=auto&server=ws://127.0.0.1:${PORT}/tf-ws`;
const DATA = mkdtempSync(join(tmpdir(), 'tf2-worlds-'));
let srv: ChildProcess | null = null;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: DATA }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv?.kill());

// the daily copy simday_<code>.json is kept on purpose after a delete (Q9, server/world/room-daily.ts) so support can restore a world
const onDisk = (code: string): boolean => readdirSync(DATA).some((f) => f.endsWith('.json') && !f.startsWith('simday_') && (f.includes(code) || readFileSync(join(DATA, f), 'utf8').includes(`"${code}"`)));

test('LEAD worlds: 5 kept, the 6th asks which to replace; confirm deletes the real one @956x440', async () => {
  test.setTimeout(420_000);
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
  const waitGame = async (p: Page) => {
    await p.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 150_000 });
    await p.evaluate(() => { (window as any).__tf.command({ type: 'setQuality', q: 'low' }); });
  };

  // first world through the UI: this phone hosts it
  await press('#st-new');
  await press('[data-preset="dad"]');
  await press('#age-ok');
  await press('#cr-save');
  await page.waitForSelector('#wd-start');
  expect(await page.locator('[data-wv="2"].on').count(), 'new worlds default to v2').toBe(1);
  await press('#wd-start');
  await waitGame(page);
  const first = (await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('.tf_room'))!;
    return { prefix: k.slice(0, -'tf_room'.length), code: localStorage.getItem(k) };
  })) as { prefix: string; code: string };
  expect(first.code).toMatch(/^[A-Z0-9]{6}$/);
  expect(onDisk(first.code), 'the world is on the server').toBe(true);

  // the family keeps 4 more (remembered on this device)
  await page.evaluate((f) => {
    const list = JSON.parse(localStorage.getItem(f.prefix + 'tf_worlds') ?? '[]');
    expect(list.length).toBe(1);
    expect(list[0].mine).toBe(true);
    for (let i = 1; i <= 4; i++) list.push({ code: 'FAKE0' + i, name: 'Old camp ' + i, mapId: 'moontrail', worldV: 1, seed: 7 + i, mine: true, last: 1000 * i });
    localStorage.setItem(f.prefix + 'tf_worlds', JSON.stringify(list));
    function expect(a: unknown) { return { toBe(b: unknown) { if (a !== b) throw new Error(`${a} !== ${b}`); } }; }
  }, first);

  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#st-worlds', { state: 'visible', timeout: 90_000 });
  expect(await page.locator('#st-worlds').textContent()).toMatch(/\(5\)/);
  await press('#st-worlds');
  await page.waitForSelector('.st-wrow');
  expect(await page.locator('.st-wrow').count()).toBe(5);
  await page.screenshot({ path: 'docs/shots/lead-worlds-list-956x440.png' });
  await press('#st-back');

  // the 6th: the form first, then the replace screen; nothing is pre-selected and the confirm is off
  await press('#st-new');
  await page.waitForSelector('#wd-start');
  await press('#wd-start');
  await page.waitForSelector('#wd-replace-ok');
  expect(await page.locator('#wd-replace-ok').isDisabled(), 'nothing is picked for the player').toBe(true);
  expect(await page.locator('.st-wrow.pick').count()).toBe(5);
  await page.screenshot({ path: 'docs/shots/lead-worlds-replace-956x440.png' });
  // Cancel keeps every world and goes back to the form
  await press('#wd-replace-cancel');
  await page.waitForSelector('#wd-start');
  expect(onDisk(first.code)).toBe(true);
  await press('#wd-start');
  await page.waitForSelector('#wd-replace-ok');

  // pick the REAL world: the confirm names it; one tap deletes it on the server and creates the new one
  await press(`#wd-pick-${first.code}`);
  await expect(page.locator('#wd-replace-ok')).toBeEnabled();
  expect(await page.locator('#wd-replace-ok').textContent()).toContain('Family camp');
  await page.screenshot({ path: 'docs/shots/lead-worlds-confirm-956x440.png' });
  await press('#wd-replace-ok');
  await waitGame(page);
  const now = (await page.evaluate((f) => {
    const list = JSON.parse(localStorage.getItem(f.prefix + 'tf_worlds') ?? '[]') as { code: string; worldV: number; mine: boolean }[];
    return { list, room: localStorage.getItem(f.prefix + 'tf_room'), v: (window as any).__tf.state.worldV };
  }, first)) as { list: { code: string; worldV: number; mine: boolean }[]; room: string; v: number };
  expect(now.list).toHaveLength(5);
  expect(now.list.some((w) => w.code === first.code), 'the replaced world is off the list').toBe(false);
  expect(now.list.filter((w) => w.code.startsWith('FAKE'))).toHaveLength(4);
  expect(now.room).not.toBe(first.code);
  expect(now.list[0]!.code).toBe(now.room);
  expect(now.list[0]!.worldV, 'the new world is v2').toBe(2);
  expect(now.v).toBe(2);
  expect(onDisk(first.code), 'the replaced world is deleted on the server').toBe(false);
  await expect.poll(() => onDisk(now.room), { message: 'the new world is on the server', timeout: 30_000 }).toBe(true); // the server writes it on its next save tick
  await browser.close();
});
