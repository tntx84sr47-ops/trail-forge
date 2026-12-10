/* ==== LIVEOPS ==== S-c9aa539 at 956x440 touch, one phone in a family room on the real room server: every pong now carries
   the hub's step gap (checked on the real pongs). A normal server (gap ~50 ms) says nothing; when the server is behind (a
   320 ms pong fed to the client's receive path — the real hub on a test machine is never that slow) two slow pongs in a row show
   «Сервер перегружен — движения могут дёргаться, это не телефон» once; more slow pongs do not repeat it.
   Needs `npm run build:server`. RU + EN. Shots: docs/shots/liveops-server-busy-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3897;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const K = process.env.CI ? 3 : 1; // the GitHub runner is ~2-3x slower than a dev machine (Nightly live)

const TXT = { ru: 'Сервер перегружен — движения могут дёргаться, это не телефон', en: 'The server is busy — moves may stutter, it is not your phone' };
let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-busy-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const shown = (page: Page, s: string) => page.evaluate((s) => document.body.innerText.includes(s), s);

for (const lang of ['ru', 'en'] as const) {
  test(`S-c9aa539: a slow room server says so once (${lang}) @956x440`, async () => {
    test.setTimeout(300_000 * K);
    const { browser, page } = await launch({ width: 956, height: 440 }, QUERY);
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 * K });
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      (window as any).__tf.command({ type: 'openPanel', panel: null });
    });
    await page.evaluate(() => { (window as any).__preRoom = 1; });
    await page.evaluate(() => (window as any).__tf.net.createRoom('family')).catch(() => undefined);
    // the page reloads into the online world: wait for the NEW page with a world (the old one can see a first snap first)
    await page.waitForFunction(() => !(window as any).__preRoom && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 * K });
    await page.evaluate(() => { (window as any).__tf.command({ type: 'openPanel', panel: null }); document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    setTimeout(() => console.log('SEEN', JSON.stringify((globalThis as any).__seen)), 25_000);
    // every real pong of the real hub now carries its step gap → the client's serverGap event
    await page.evaluate(() => { const w = window as any; w.__gaps = []; w.__tf.net.on((e: any) => { if (e.k === 'serverGap') w.__gaps.push(e.ms); }); });
    const gaps = () => page.evaluate(() => (window as any).__gaps as number[]);
    const ping = async () => { const n = (await gaps()).length; await page.evaluate(() => (window as any).__tf.net.heartbeat()); await expect.poll(async () => (await gaps()).length, { timeout: 10_000 * K }).toBeGreaterThan(n); }; // ≥ 1: the game's own heartbeat may add a pong
    await ping();
    await ping();
    const real = await gaps();
    expect(real.every((g) => typeof g === 'number' && g >= 0 && g < 150)).toBe(true); // a normal server: ~50 ms
    await page.waitForTimeout(300);
    expect(await shown(page, TXT[lang])).toBe(false);
    // the server falls behind (a 320 ms gap; the real hub on a test machine is never that slow): the same wire message fed to
    // the client's own receive path, back to back (the game's real ~50 ms pongs every 10 s would rightly reset "in a row").
    const slowPongs = (n: number, txt: string, holdForShot = false) => page.evaluate(({ n, txt, holdForShot }) => {
      const net = (window as any).__tf.net;
      const seen: boolean[] = [];
      // shot only: the online world's software-GPU screenshot takes longer than the toast's 3 s, so a 3000 ms timer
      // set during this call (the toast's own) lasts 15 s; setTimeout is restored right after
      const orig = window.setTimeout;
      if (holdForShot) (window as any).setTimeout = (f: TimerHandler, ms?: number, ...a: unknown[]) => orig(f, ms === 3000 ? 15_000 : ms, ...a);
      for (let i = 0; i < n; i++) {
        net.onMessage(JSON.stringify({ t: 'pong', at: Date.now(), gap: 320 })); // event + hud toast are synchronous:
        seen.push(!!document.getElementById('toastStack')?.textContent?.includes(txt)); // in the DOM (innerText lags a fade-in)
      }
      window.setTimeout = orig;
      return seen;
    }, { n, txt, holdForShot });
    expect(await slowPongs(2, TXT[lang], true)).toEqual([false, true]); // one slow pong is not enough, two in a row say it
    await page.screenshot({ path: `docs/shots/liveops-server-busy-${lang}-956x440.png` });
    await expect.poll(() => shown(page, TXT[lang]), { timeout: 30_000 * K }).toBe(false);
    expect(await slowPongs(3, TXT[lang])).toEqual([false, false, false]); // still slow: not repeated within 10 min
    await browser.close();
  });
}
