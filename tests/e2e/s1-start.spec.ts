/* S1 start of the game: new phone -> title -> who is playing -> character creator -> new world (server) ->
   a second phone joins by the 6-letter code -> both see each other's look; the server restarts and the world is still there.
   UI actions are real CDP touches. Needs `npm run build:server` first. The title is requested with ?title=1 (automation skips it by default). */
import { test, expect, chromium, type Page, type Browser, type BrowserContext, type CDPSession } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3881;
const QUERY = `?title=1&gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const DATA = mkdtempSync(join(tmpdir(), 'tf2-s1-'));
const SHOTS = process.env.TF_SHOTS ?? '/tmp/s1-shots';
let srv: ChildProcess | null = null;
const startServer = async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: DATA }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
};
const stopServer = async () => {
  srv?.kill();
  srv = null;
  await new Promise((r) => setTimeout(r, 600));
};
test.beforeAll(async () => {
  mkdirSync(SHOTS, { recursive: true });
  await startServer();
});
test.afterAll(() => {
  srv?.kill();
});

interface Phone {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
}
async function phone(browser: Browser, w = 956, h = 440): Promise<Phone> {
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp };
}
/** A real touch on the element (it is scrolled into view first when the list is long). */
async function press(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
  await p.page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(80);
  await tap(p.cdp, await centerOf(p.page, sel));
  await p.page.waitForTimeout(120);
}
const noOverflow = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector('.st-screen')!.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), sw: document.documentElement.scrollWidth, vw: innerWidth };
  });

async function waitGame(page: Page, timeout = 150_000) {
  await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}

test.setTimeout(900_000);

test('S1: new phone -> creator -> new world -> second phone joins by code -> both see each other; restart keeps the world', async () => {
  const browser = await chromium.launch({ headless: true, args: SWIFT });

  /* ---- phone A: the owner ---- */
  const A = await phone(browser);
  await A.page.waitForSelector('#st-new', { timeout: 90_000 });
  expect(await A.page.locator('#st-continue').count()).toBe(0);
  expect(await A.page.locator('#st-join').count()).toBe(1);
  expect(await A.page.locator('#st-settings').count()).toBe(1);
  const titleBox = await noOverflow(A.page);
  expect(titleBox.sw).toBeLessThanOrEqual(titleBox.vw);
  await A.page.screenshot({ path: join(SHOTS, '01-title-956x440.png') });

  await press(A, '#st-new');
  await A.page.waitForSelector('[data-preset="dad"]');
  await A.page.screenshot({ path: join(SHOTS, '02-who-956x440.png') });
  await press(A, '[data-preset="dad"]');
  await press(A, '#age-ok'); // J1 #10: the age screen comes before the creator

  // creator: live preview canvas, big buttons, name is the only typing
  await A.page.waitForSelector('#cr-canvas');
  await A.page.waitForSelector('#cr-save');
  await A.page.waitForTimeout(1500);
  await A.page.screenshot({ path: join(SHOTS, '03-creator-956x440.png') });
  const nameBox = await A.page.locator('#cr-name').boundingBox();
  expect(nameBox!.height).toBeGreaterThanOrEqual(44);
  expect(await A.page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('cr-name')!).fontSize))).toBeGreaterThanOrEqual(16);
  await press(A, '[data-f="skin"][data-v="6"]');
  await press(A, '[data-f="hairStyle"][data-v="3"]');
  await press(A, '[data-f="hairColor"][data-v="6"]');
  await press(A, '[data-f="beard"][data-v="2"]');
  await press(A, '[data-f="top"][data-v="3"]');
  await press(A, '[data-f="accent"][data-v="4"]');
  await press(A, '#cr-undo'); // undoes the accent
  await press(A, '[data-f="accent"][data-v="4"]');
  await A.page.fill('#cr-name', 'Саша');
  const canvasOk = await A.page.evaluate(() => {
    const c = document.getElementById('cr-canvas') as HTMLCanvasElement;
    return c.width > 50 && c.height > 50;
  });
  expect(canvasOk).toBe(true);
  await press(A, '#cr-save');

  // new world: name, mode, map, start
  await A.page.waitForSelector('#wd-start');
  await A.page.screenshot({ path: join(SHOTS, '04-newworld-956x440.png') });
  await A.page.fill('#wd-name', 'Лагерь Саши');
  await press(A, '[data-map="florida"]');
  await press(A, '#wd-start');
  await waitGame(A.page);
  await A.page.waitForFunction(() => !!(window as any).__tf.net.room, null, { timeout: 60_000 });
  const a0: any = await A.page.evaluate(() => {
    const tf = (window as any).__tf;
    const id = Object.keys(localStorage).find((k) => k.endsWith('.tf_room'))!;
    return { code: localStorage.getItem(id), me: tf.net.playerId, map: tf.state.mapId, look: tf.state.heroLook, nick: tf.state.nickname, room: tf.net.room?.name, mapRoom: tf.net.room?.map };
  });
  expect(a0.code).toMatch(/^[A-Z0-9]{6}$/);
  expect(a0.map).toBe('florida');
  expect(a0.look.skin).toBe(6);
  expect(a0.look.hairStyle).toBe('bun');
  expect(a0.nick).toBe('Саша');
  expect(a0.mapRoom).toBe('florida');
  const code: string = a0.code;

  /* ---- phone B: joins by the code ---- */
  const B = await phone(browser);
  await B.page.waitForSelector('#st-join', { timeout: 90_000 });
  await press(B, '#st-join');
  await B.page.waitForSelector('[data-preset="other"]');
  await press(B, '[data-preset="other"]');
  await press(B, '#age-ok'); // J1 #10: the age screen comes before the creator
  await B.page.waitForSelector('#cr-save');
  await press(B, '[data-f="body"][data-v="1"]'); // child body
  await press(B, '[data-f="skin"][data-v="2"]');
  await press(B, '[data-f="hairStyle"][data-v="2"]');
  await B.page.fill('#cr-name', 'Ева');
  await press(B, '#cr-save');
  await B.page.waitForSelector('#jn-code');
  await B.page.screenshot({ path: join(SHOTS, '05-join-956x440.png') });
  await B.page.fill('#jn-code', 'ZZZZZZ');
  await press(B, '#jn-go');
  await B.page.waitForFunction(() => document.getElementById('jn-err')?.textContent, null, { timeout: 30_000 }); // unknown world: a clear message
  await B.page.waitForTimeout(1800); // the server rate-limits join attempts (hub JOIN_MIN_GAP_MS = 1.5 s): a real player reads the message first
  await B.page.fill('#jn-code', code.toLowerCase());
  await press(B, '#jn-go');
  await waitGame(B.page);
  await B.page.waitForFunction(() => !!(window as any).__tf.net.room, null, { timeout: 60_000 });
  const b0: any = await B.page.evaluate(() => {
    const tf = (window as any).__tf;
    return { me: tf.net.playerId, map: tf.state.mapId, look: tf.state.heroLook, nick: tf.state.nickname, room: tf.net.room?.code };
  });
  expect(b0.room).toBe(code);
  expect(b0.map).toBe('florida');
  expect(b0.nick).toBe('Ева');

  /* ---- both see each other's look ---- */
  const wire = (page: Page, id: string) =>
    page.evaluate((i) => (window as any).__tf.net.room?.members.find((m: any) => m.id === i)?.app ?? null, id);
  await A.page.waitForFunction((i) => !!(window as any).__tf.net.room?.members.find((m: any) => m.id === i), b0.me, { timeout: 60_000 });
  await B.page.waitForFunction((i) => !!(window as any).__tf.net.room?.members.find((m: any) => m.id === i), a0.me, { timeout: 60_000 });
  const appB = (await wire(A.page, b0.me)) as string;
  const appA = (await wire(B.page, a0.me)) as string;
  expect(appA).toMatch(/^1[0-9a-f]{15}$/);
  expect(appB).toMatch(/^1[0-9a-f]{15}$/);
  expect(appA).not.toBe(appB);
  expect(appB[1]).toBe('1'); // child body
  expect(appA[2]).toBe('6'); // skin
  // the remote hero rigs are built from those looks (child is smaller)
  const rig = (page: Page, id: string) => page.waitForFunction((i) => (window as any).__tf.remotePlayers().find((r: any) => r.id === i), id, { timeout: 90_000 });
  await rig(A.page, b0.me);
  await rig(B.page, a0.me);
  const seenByA: any = await A.page.evaluate((i) => (window as any).__tf.remotePlayers().find((r: any) => r.id === i), b0.me);
  const seenByB: any = await B.page.evaluate((i) => (window as any).__tf.remotePlayers().find((r: any) => r.id === i), a0.me);
  expect(seenByA.app).toBe(appB);
  expect(seenByB.app).toBe(appA);
  expect(seenByA.scale).toBeCloseTo(0.78, 2);
  expect(seenByB.scale).toBeCloseTo(1, 2);
  await A.page.screenshot({ path: join(SHOTS, '06-game-owner-956x440.png') });
  await B.page.screenshot({ path: join(SHOTS, '07-game-guest-956x440.png') });

  /* ---- the server restarts: the world and both looks are still there ---- */
  await A.page.close();
  await B.page.close();
  await stopServer();
  await startServer();
  // the same phone (same storage) opens the game again
  const page2 = await A.context.newPage();
  await page2.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  const A2: Phone = { context: A.context, page: page2, cdp: await A.context.newCDPSession(page2) };
  await A2.page.waitForSelector('#st-continue', { timeout: 90_000 }); // Continue: the last world in one tap
  await A2.page.screenshot({ path: join(SHOTS, '08-title-continue-956x440.png') });
  await press(A2, '#st-continue');
  await waitGame(A2.page);
  await A2.page.waitForFunction(() => (window as any).__tf.net.room?.members?.length === 2, null, { timeout: 60_000 });
  const after: any = await A2.page.evaluate(() => {
    const tf = (window as any).__tf;
    return { code: tf.net.room.code, name: tf.net.room.name, map: tf.net.room.map, apps: tf.net.room.members.map((m: any) => m.app).sort(), me: tf.net.playerId, look: tf.state.heroLook };
  });
  expect(after.code).toBe(code);
  expect(after.name).toBe('Лагерь Саши');
  expect(after.map).toBe('florida');
  expect(after.me).toBe(a0.me);
  expect(after.apps).toEqual([appA, appB].sort());
  expect(after.look.skin).toBe(6);
  await browser.close();
});
