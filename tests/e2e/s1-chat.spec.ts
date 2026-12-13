/* S1 in the world: free chat (All / Family, whisper, word filter, rate limit, mute, report), wardrobe, owner world menu (kick).
   Two phones on the authoritative server; every UI action is a real CDP touch. Needs `npm run build:server` first. */
import { test, expect, chromium, type Page, type Browser, type BrowserContext, type CDPSession } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3882;
const QUERY = `?title=1&gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const SHOTS = process.env.TF_SHOTS ?? '/tmp/s1-shots';
let srv: ChildProcess;
test.beforeAll(async () => {
  mkdirSync(SHOTS, { recursive: true });
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-s1c-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv?.kill());

interface Phone {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
}
async function phone(browser: Browser): Promise<Phone> {
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  // ==== LIVEOPS ==== E2E-RED-DIG: a new world's story plays a lantern cutscene mid-chat; its full-screen input
  // block (z 899) ate the Send tap. This spec checks chat, not story: every cutscene counts as seen before boot.
  const seen = JSON.stringify(readdirSync('client/public/assets/g6/cutscenes').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));
  await context.addInitScript((v) => localStorage.setItem('tf.cutscenes.seen', v), seen); // ==== LIVEOPS ====
  const page = await context.newPage();
  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  return { context, page, cdp: await context.newCDPSession(page) };
}
async function press(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
  await p.page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(80);
  await tap(p.cdp, await centerOf(p.page, sel));
  await p.page.waitForTimeout(150);
}
async function inGame(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
  await page.waitForFunction(() => !!(window as any).__tf.net.room, null, { timeout: 60_000 });
}
const lines = (p: Phone) => p.page.evaluate(() => ((window as any).__tf.net.chatLog as any[]).map((l) => ({ ch: l.ch, text: l.text, from: l.from, masked: !!l.masked })));
const rendered = (p: Phone) => p.page.evaluate(() => [...document.querySelectorAll('#s1-log .s1-line')].map((n) => n.textContent ?? ''));
async function say(p: Phone, text: string) {
  // ==== LIVEOPS ==== E2E-SWEEP-REST: the server takes one line a second (CHAT_MIN_GAP_MS) and the waits below leave ~100 ms;
  // under SwiftShader a send can land early → 'chat_slow' and the line is dropped. Send again after a second, like a person would.
  for (let i = 0; i < 3; i++) {
    await p.page.evaluate(() => { (window as any).__tf.net.lastError = null; });
    await p.page.fill('#s1-input', text);
    await press(p, '#s1-send');
    await p.page.waitForTimeout(400);
    if ((await p.page.evaluate(() => (window as any).__tf.net.lastError)) !== 'chat_slow') return;
    await p.page.waitForTimeout(1100);
  }
}
async function waitLine(p: Phone, text: string, ch?: string) {
  await p.page.waitForFunction(([t, c]) => ((window as any).__tf.net.chatLog as any[]).some((l) => l.text.includes(t) && (!c || l.ch === c)), [text, ch ?? ''], { timeout: 20_000 });
}

test.setTimeout(900_000);

test('S1 chat, wardrobe, owner menu: two phones', async () => {
  const browser = await chromium.launch({ headless: true, args: SWIFT });

  /* owner: Dad -> new world */
  const A = await phone(browser);
  await press(A, '#st-new');
  await press(A, '[data-preset="dad"]');
  await press(A, '#age-ok'); // J1 #10: the age screen comes before the creator
  await A.page.waitForSelector('#cr-save');
  await press(A, '#cr-save');
  await press(A, '#wd-start');
  await inGame(A.page);
  const room: any = await A.page.evaluate(() => ({ code: (window as any).__tf.net.room.code, me: (window as any).__tf.net.playerId }));

  /* a guest joins by code (a guest profile needs no creator) */
  const B = await phone(browser);
  await press(B, '#st-join');
  await press(B, '[data-preset="guest"]');
  await B.page.waitForSelector('#jn-code');
  await B.page.fill('#jn-code', room.code);
  await press(B, '#jn-go');
  await inGame(B.page);
  const bId: string = await B.page.evaluate(() => (window as any).__tf.net.playerId);
  await A.page.waitForFunction((i) => (window as any).__tf.net.room.members.some((m: any) => m.id === i), bId, { timeout: 60_000 });
  await B.page.waitForFunction(() => document.getElementById('s1-chat-btn') && !(document.getElementById('s1-chat-btn') as HTMLElement).hidden);

  /* All channel, free typing */
  await press(A, '#s1-chat-btn');
  await A.page.waitForSelector('#s1-input');
  const inputSize = await A.page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('s1-input')!).fontSize));
  expect(inputSize).toBeGreaterThanOrEqual(16);
  await say(A, 'Привет, Гость! Идём к озеру?');
  await waitLine(B, 'к озеру');
  expect((await lines(B)).find((l) => l.text.includes('озеру'))!.ch).toBe('all');
  await B.page.waitForFunction(() => (document.getElementById('s1-badge') as HTMLElement).textContent === '1' && !(document.getElementById('s1-badge') as HTMLElement).hidden);
  await A.page.screenshot({ path: join(SHOTS, '10-chat-owner-956x440.png') });

  /* rate limit: a second message within a second is refused with a clear note */
  await A.page.evaluate(() => {
    const input = document.getElementById('s1-input') as HTMLInputElement;
    const send = document.getElementById('s1-send') as HTMLElement;
    for (const t of ['one', 'two']) {
      input.value = t;
      send.click();
    }
  });
  await A.page.waitForFunction(() => /not so fast|Не так быстро/i.test(document.querySelector('.s1-toast')?.textContent ?? ''), null, { timeout: 10_000 });
  await A.page.waitForTimeout(1200);

  /* Family channel: the guest never sees it */
  await press(A, '#s1-tab-family');
  await say(A, 'семейный секрет');
  await A.page.waitForFunction(() => ((window as any).__tf.net.chatLog as any[]).some((l) => l.text === 'семейный секрет' && l.ch === 'family'));
  await A.page.waitForTimeout(1500);
  expect((await lines(B)).some((l) => l.text === 'семейный секрет')).toBe(false);
  await press(A, '#s1-tab-all');

  /* word filter masks, the original never reaches the guest */
  await A.page.waitForTimeout(1100);
  await say(A, 'you are a shit player');
  await waitLine(B, 'player');
  const masked = (await lines(B)).find((l) => l.text.includes('player'))!;
  expect(masked.text).not.toMatch(/shit/i);
  expect(masked.masked).toBe(true);

  /* guest opens the chat; taps the owner's name -> whisper */
  await press(B, '#s1-chat-btn');
  await B.page.waitForSelector('#s1-log .s1-who');
  expect(await B.page.evaluate(() => (document.getElementById('s1-tab-family') as HTMLElement).hidden)).toBe(true);
  await press(B, '#s1-log .s1-who');
  await press(B, '[data-act="whisper"]');
  await say(B, 'тихо, только тебе');
  await waitLine(A, 'только тебе', 'whisper');
  await A.page.waitForTimeout(1000);
  await say(A, 'ответ всем'); // A did not whisper: everybody (B) gets it, whisper stays between two
  await waitLine(B, 'ответ всем', 'all');

  /* the guest mutes the owner: new lines of the owner are not shown any more */
  await press(B, '#s1-log .s1-who');
  await press(B, '[data-act="mute"]');
  await A.page.waitForTimeout(1100);
  await say(A, 'ты меня слышишь?');
  await waitLine(B, 'слышишь');
  expect((await rendered(B)).some((r) => r.includes('слышишь'))).toBe(false);

  /* report goes to the owner's world menu */
  await B.page.evaluate(() => { localStorage.removeItem('tf_chat_lists'); });
  await press(B, '#s1-chat-x');
  await press(B, '#s1-chat-btn');
  await B.page.evaluate(() => { (window as any).__tf.net.reportPlayer((window as any).__tf.net.room.host, 'test'); });
  await press(A, '#s1-chat-x');

  /* wardrobe: free, any time; the other phone sees the new look */
  await press(A, '[data-act="menu"]');
  await press(A, '[data-m="wardrobe"]');
  await A.page.waitForSelector('#cr-canvas');
  expect(await A.page.evaluate(() => (document.getElementById('cr-name') as HTMLInputElement).readOnly)).toBe(true);
  await press(A, '[data-f="skin"][data-v="5"]');
  await press(A, '[data-f="hairStyle"][data-v="9"]');
  await A.page.screenshot({ path: join(SHOTS, '11-wardrobe-956x440.png') });
  await press(A, '#cr-save');
  await A.page.waitForFunction(() => (window as any).__tf.state.heroLook.skin === 5);
  await B.page.waitForFunction((i) => (window as any).__tf.net.room.members.find((m: any) => m.id === i)?.app?.[2] === '5', room.me, { timeout: 60_000 });
  await B.page.waitForFunction((i) => (window as any).__tf.remotePlayers().find((r: any) => r.id === i)?.app?.[2] === '5', room.me, { timeout: 60_000 });

  /* owner world menu: members, reports, kick */
  await press(A, '[data-act="menu"]');
  await press(A, '[data-m="s1world"]');
  await A.page.waitForSelector('#s1-world .s1-member');
  expect(await A.page.locator('#s1-world .s1-member').count()).toBe(2);
  await press(A, '#s1-reports-btn');
  await A.page.waitForSelector('#s1-world .s1-reports li');
  expect(await A.page.locator('#s1-world .s1-reports li').first().textContent()).toMatch(/→.*ответ всем|→.*озеру/);
  await A.page.screenshot({ path: join(SHOTS, '12-owner-menu-956x440.png') });
  await press(A, `[data-kick="${bId}"]`);
  // the kicked phone goes back to the title and says why
  await B.page.waitForSelector('#st-notice', { timeout: 60_000 });
  expect(await B.page.locator('#st-notice').textContent()).toMatch(/removed|убрал/i);
  await B.page.screenshot({ path: join(SHOTS, '13-kicked-title-956x440.png') });
  await A.page.waitForFunction((i) => !(window as any).__tf.net.room.members.some((m: any) => m.id === i && m.online), bId, { timeout: 20_000 });

  /* the owner deletes the world: back to the title with a note, no Continue left */
  await press(A, '#s1-delete');
  await press(A, '#s1-delete');
  await A.page.waitForSelector('#st-notice', { timeout: 60_000 });
  expect(await A.page.locator('#st-notice').textContent()).toMatch(/удал|deleted/i);
  expect(await A.page.locator('#st-continue').count()).toBe(0);
  await browser.close();
});
