/* ==== LIVEOPS ==== S-225f37e: the server caps the worlds one player hosts at 5, so a phone whose list was cleared (or a second
   install with the same player) cannot make a 6th. Real taps at 956x440 against the real room server (`npm run build:server` first):
   the phone makes its first world through the UI; four more worlds are made on the server with the SAME player token (another phone);
   the phone's list still shows 1, so it does not ask to replace — the server refuses, the phone says why in RU/EN, and every world stays. */
import { test, expect, chromium } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3899;
const WS = `ws://127.0.0.1:${PORT}/tf-ws`;
const QUERY = `?title=1&gpu=1&world=auto&server=${WS}`;
const DATA = mkdtempSync(join(tmpdir(), 'tf2-cap-'));
let srv: ChildProcess | null = null;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: DATA }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv?.kill());

const onDisk = (code: string): boolean => readdirSync(DATA).some((f) => f.endsWith('.json') && (f.includes(code) || readFileSync(join(DATA, f), 'utf8').includes(`"${code}"`)));

/** "Another phone" with the same player token makes one world on the server; resolves its code (or the error key). */
function otherPhoneCreates(token: string, name: string): Promise<string> {
  return new Promise((done, fail) => {
    const ws = new WebSocket(WS);
    const t = setTimeout(() => fail(new Error('no answer')), 15_000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token, resume: false }));
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'createRoom', mode: 'family', name }));
      else if (m.t === 'room' || m.t === 'error') {
        clearTimeout(t);
        ws.close();
        done(m.t === 'room' ? m.room.code : m.k);
      }
    };
  });
}

/** What the server says when a stranger tries to join this code: the room code, or the error key. */
function joinAnswer(code: string): Promise<string> {
  return new Promise((done, fail) => {
    const ws = new WebSocket(WS);
    const t = setTimeout(() => fail(new Error('no answer')), 15_000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', v: 2, name: 'Guest', profile: 'adult', char: 'hero', resume: false }));
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'joinRoom', code }));
      else if (m.t === 'room' || m.t === 'error') {
        clearTimeout(t);
        ws.close();
        done(m.t === 'room' ? m.room.code : m.k);
      }
    };
  });
}

for (const lang of ['ru', 'en'] as const) {
  test(`server world cap: a 6th world is refused even when the phone's list is short, nothing deleted (${lang}) @956x440`, async () => {
    test.setTimeout(300_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true, locale: lang === 'ru' ? 'ru-RU' : 'en-US' });
    await ctx.addInitScript((l) => { if (!sessionStorage.getItem('tf-cap-lang')) { localStorage.setItem('tf_lang', l); sessionStorage.setItem('tf-cap-lang', '1'); } }, lang);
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

    // the first world through the UI: this phone hosts it
    await press('#st-new');
    await press('[data-preset="dad"]');
    await press('#age-ok');
    await press('#cr-save');
    await press('#wd-start');
    await page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 150_000 });
    const me = (await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.endsWith('.tf_room'))!;
      const prefix = k.slice(0, -'tf_room'.length);
      return { prefix, code: localStorage.getItem(k)!, token: localStorage.getItem(prefix + 'tf_token') ?? localStorage.getItem('tf_token') };
    })) as { prefix: string; code: string; token: string | null };
    expect(me.token, 'the phone has its player token').toBeTruthy();

    // the same player makes four more worlds from another phone (1.6 s apart: the server's join throttle)
    const others: string[] = [];
    for (let i = 1; i <= 4; i++) {
      await page.waitForTimeout(1_700);
      others.push(await otherPhoneCreates(me.token!, 'Other phone ' + i));
    }
    for (const c of others) expect(c).toMatch(/^[A-Z0-9]{6}$/);

    // back on this phone: its list still holds one world, so it goes straight to the server — which refuses
    await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#st-new', { state: 'visible', timeout: 90_000 });
    // the game's own connection was replaced by the other phone and came back: its welcome may ALREADY have brought the four
    // worlds home (S-017ac69). Model a phone that has not been online since: its list holds only its own world.
    await page.evaluate((p) => {
      const list = JSON.parse(localStorage.getItem(p.prefix + 'tf_worlds') ?? '[]') as { code: string }[];
      localStorage.setItem(p.prefix + 'tf_worlds', JSON.stringify(list.filter((w) => w.code === p.code)));
    }, me);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#st-new', { state: 'visible', timeout: 90_000 });
    const listed = await page.evaluate((p) => (JSON.parse(localStorage.getItem(p + 'tf_worlds') ?? '[]') as unknown[]).length, me.prefix);
    expect(listed, 'the phone knows only its own world').toBe(1);
    await page.waitForTimeout(1_700);
    await press('#st-new');
    await page.waitForSelector('#wd-start');
    await press('#wd-start');
    await expect(page.locator('#wd-err')).toContainText(lang === 'ru' ? 'У вас уже 5 миров' : 'You already host 5 worlds', { timeout: 30_000 });
    await page.evaluate(() => document.querySelector('#wd-err')?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: `docs/shots/liveops-world-cap-${lang}-956x440.png` });
    expect(await page.evaluate(() => !!(window as any).__tf?.net?.room), 'no 6th world was entered').toBe(false);

    // nothing was deleted: all five worlds are still on the server
    for (const c of [me.code, ...others]) await expect.poll(() => onDisk(c), { message: `world ${c} kept`, timeout: 30_000 }).toBe(true);

    // S-017ac69: the server's welcome brought the other phone's worlds back into «My worlds» on THIS phone
    const back = await page.evaluate((p) => (JSON.parse(localStorage.getItem(p + 'tf_worlds') ?? '[]') as { code: string; mine?: boolean }[]), me.prefix);
    expect(back.map((w) => w.code).sort()).toEqual([me.code, ...others].sort());
    expect(back.every((w) => w.mine === true)).toBe(true);
    // Start again → the replace screen lists the real five; replacing one of the other phone's worlds works from here
    await page.waitForTimeout(1_700);
    await press('#wd-start');
    await page.waitForSelector('#wd-replace-ok');
    expect(await page.locator('.st-wrow.pick').count()).toBe(5);
    await page.screenshot({ path: `docs/shots/liveops-world-cap-replace-${lang}-956x440.png` });
    await press(`#wd-pick-${others[0]}`);
    await press('#wd-replace-ok');
    await page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 150_000 });
    const fresh = await page.evaluate(() => (window as any).__tf.net.room.code as string);
    expect([me.code, ...others]).not.toContain(fresh);
    expect(await joinAnswer(others[0]!), 'the replaced world is gone from the server (its daily copy may stay on disk: LEAD Q9)').toBe('no_room');
    expect(await joinAnswer(others[1]!), 'the other worlds stay').toMatch(/^[A-Z0-9]{6}$/);
    await browser.close();
  });
}

/* Found while building the cap test: the server's hello put a returning player back into their LAST room, and the start screen
   took that room as the answer to «New world» — sometimes the family landed in the old world instead of a new one (a race).
   Now a create/join connection says `resume: false`. Three new worlds in a row must be three different worlds. */
test('«New world» after playing a world makes a NEW world, never the old one (3 in a row) @956x440', async () => {
  test.setTimeout(300_000);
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
  const inWorld = () => page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 150_000 }).then(() => page.evaluate(() => (window as any).__tf.net.room.code as string));
  await press('#st-new');
  await press('[data-preset="dad"]');
  await press('#age-ok');
  await press('#cr-save');
  await press('#wd-start');
  const codes = [await inWorld()];
  for (let i = 0; i < 3; i++) {
    await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1_700); // the server's join throttle
    await press('#st-new');
    await press('#wd-start');
    codes.push(await inWorld());
  }
  console.log('worlds in a row:', codes.join(' '));
  expect(new Set(codes).size, `every «New world» is a new world: ${codes.join(' ')}`).toBe(4);
  await browser.close();
});
