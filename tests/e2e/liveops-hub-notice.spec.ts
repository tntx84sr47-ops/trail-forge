/* ==== LIVEOPS ==== S-279a028: a parent in a Hardcore world on the real room server (956x440, the game's own net client)
   is told when a child profile tries to come in: the child is still refused ('hardcore_adults_only'), and the parent's
   phone shows one calm toast with the child's name, in RU and in EN. Needs `npm run build:server`.
   Shots: docs/shots/liveops-hub-notice-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3897;
const WS = `ws://127.0.0.1:${PORT}/tf-ws`;
const QUERY = `?gpu=1&server=${WS}`;
let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-notice-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

/** A child's phone (raw socket) tries to join `code`; resolves the server's answer (error key or 'room'). */
function childTries(code: string, name: string): Promise<string> {
  return new Promise((done, fail) => {
    const ws = new WebSocket(WS);
    const t = setTimeout(() => fail(new Error('no answer')), 15_000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', v: 2, name, profile: 'child', kind: 'child', char: 'hero', resume: false }));
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.t === 'welcome') ws.send(JSON.stringify({ t: 'joinRoom', code }));
      else if (m.t === 'room' || m.t === 'error') {
        clearTimeout(t);
        ws.close();
        done(m.t === 'room' ? 'room' : m.k);
      }
    };
  });
}

for (const lang of ['ru', 'en'] as const) {
  test(`S-279a028: the parent in a Hardcore world hears that a child was refused (${lang}) @956x440`, async () => {
    test.setTimeout(300_000);
    const A = await launch({ width: 956, height: 440 }, QUERY);
    await A.page.evaluate((l) => { localStorage.setItem('tf.locale', l); (window as any).__tf.state.parental.profile = 'adult'; }, lang);
    await A.page.waitForTimeout(1600);
    await ev(A.page, `tf.net.createRoom('hardcore', { pin: '2468' })`).catch(() => undefined);
    await A.page.waitForFunction(() => !!(window as any).__tf?.net?.room?.code && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    const code = (await ev(A.page, 'tf.net.room.code')) as string;
    await A.page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });

    const name = lang === 'ru' ? 'Аня' : 'Anya';
    expect(await childTries(code, name)).toBe('hardcore_adults_only'); // still refused, as before
    // one atomic read while the toast is up (each evaluate can take seconds on a software GPU)
    const seen = (await (await A.page.waitForFunction(() => {
      const e = document.getElementById('pn-toast');
      if (!e || e.hidden || !e.textContent) return null;
      const r = e.getBoundingClientRect();
      return { text: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    }, null, { timeout: 15_000 })).jsonValue()) as { text: string; x: number; y: number; w: number; h: number; vw: number; vh: number };
    expect(seen.text).toContain(name);
    expect(seen.text).toContain(lang === 'ru' ? 'только для взрослых' : 'adults-only');
    expect(seen.x >= 0 && seen.y >= 0 && seen.x + seen.w <= seen.vw && seen.y + seen.h <= seen.vh).toBe(true);
    await A.page.evaluate(() => { document.getElementById('pn-toast')!.hidden = false; }); // the shot keeps the toast that was really shown (it hides after 6 s)
    await A.page.screenshot({ path: `docs/shots/liveops-hub-notice-${lang}-956x440.png` });
    // the parent is still in the world, untouched
    expect(await ev(A.page, 'tf.net.room.code')).toBe(code);
    await A.browser.close();
  });
}
