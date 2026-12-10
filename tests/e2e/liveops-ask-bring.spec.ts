/* ==== LIVEOPS ==== S-679472b «ask to bring it», two phones in one family room on the real room server (956x440, touch):
   Dad opens My storage → 👪 Family → Аня and taps a thing in her bag; Аня's phone shows «Папа просит: <thing>»
   (in her language), Dad's phone confirms «Попросили Аня: …». Needs `npm run build:server`.
   Shots: docs/shots/liveops-ask-bring-{dad,kid}-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { centerOf, launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3895;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const K = process.env.CI ? 3 : 1; // the GitHub runner is ~2-3x slower than a dev machine (Nightly live)

let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-ask-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const who = (page: Page, lang: string, name: string, profile: 'adult' | 'child') =>
  page.evaluate(({ lang, name, profile }) => {
    localStorage.setItem('tf.locale', lang);
    localStorage.setItem('tf_identity', JSON.stringify({ name, profile, kind: profile, char: 'hero' }));
    const s = (window as any).__tf.state;
    s.nickname = name;
    s.parental.profile = profile;
  }, { lang, name, profile });
const unblock = (page: Page) => page.evaluate(() => {
  document.getElementById('tutSkip')?.click();
  setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
  (window as any).__tf.command({ type: 'openPanel', panel: null });
});
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 * K });
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const toast = (page: Page) => page.waitForFunction(() => {
  const e = document.getElementById('pn-toast');
  return e && !e.hidden && e.textContent ? e.textContent : null;
}, null, { timeout: 20_000 * K, polling: 100 }).then((h) => h.jsonValue() as Promise<string>);

for (const lang of ['ru', 'en'] as const) {
  test(`S-679472b: Dad taps a thing in Аня's list, her phone asks for it (${lang}) @956x440`, async () => {
    test.setTimeout(420_000 * K);
    const A = await launch({ width: 956, height: 440 }, QUERY);
    const B = await launch({ width: 956, height: 440 }, QUERY);
    const dadName = lang === 'ru' ? 'Папа' : 'Dad';
    await who(A.page, lang, dadName, 'adult');
    await who(B.page, lang, 'Аня', 'child');
    await A.page.waitForTimeout(1500);
    // creating / joining reloads the page into the online world: mark the old page and wait for the NEW one with a world
    // (the old page can see the room code and even a first snap before it reloads — a 13-min CI-style run hit that race)
    const fresh = (p: Page) => p.waitForFunction(() => !(window as any).__preRoom && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 * K });
    await A.page.evaluate(() => { (window as any).__preRoom = 1; });
    await ev(A.page, `tf.net.createRoom('family')`).catch(() => undefined);
    await fresh(A.page);
    const code = (await ev(A.page, 'tf.net.room.code')) as string;
    await B.page.evaluate(() => { (window as any).__preRoom = 1; });
    await ev(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`).catch(() => undefined);
    await fresh(B.page);
    await A.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 60_000 * K });
    for (const p of [A.page, B.page]) await unblock(p);
    const kid = (await ev(B.page, 'tf.net.playerId')) as string;
    // Аня carries something Dad can ask for (her bag lives in the shared world, the server gives it to both phones)
    await A.page.waitForFunction((kid) => ((window as any).__tf.state.slices?.[kid]?.inventory ?? (window as any).__tf.state.players?.[kid] ? true : false), kid, { timeout: 30_000 * K });

    // Dad: My storage → Family → Аня (real finger taps)
    await A.page.evaluate(() => { const b = document.createElement('button'); b.dataset.itemsStorage = '1'; document.body.appendChild(b); b.click(); b.remove(); });
    await tapSel(A.page, A.cdp, '#tf-storage [data-st="fam"]');
    await tapSel(A.page, A.cdp, `#tf-storage .st-fam tr[data-st="who"][data-pid="${kid}"]`);
    await A.page.waitForSelector('#tf-storage [data-ms-who] .tf-ask-hint', { timeout: 10_000 * K });
    const hint = (await A.page.textContent('#tf-storage [data-ms-who] .tf-ask-hint'))!;
    expect(hint).toContain(lang === 'ru' ? 'попросить принести' : 'ask for it');
    const chip = '#tf-storage [data-ms-who] [data-ms="bag"] .ms-it';
    await A.page.waitForSelector(chip, { timeout: 10_000 * K });
    const thing = ((await A.page.getAttribute(chip, 'title')) ?? '').trim();
    expect(thing.length).toBeGreaterThan(0);
    await A.page.screenshot({ path: `docs/shots/liveops-ask-bring-dad-${lang}-956x440.png` });
    const [onKid, onDad] = [toast(B.page), toast(A.page)]; // both phones at once (a toast lasts 6 s, a shot takes seconds)
    await tapSel(A.page, A.cdp, chip);
    expect(await onKid).toBe(`${dadName} ${lang === 'ru' ? 'просит' : 'asks'}: ${thing}`);
    await B.page.screenshot({ path: `docs/shots/liveops-ask-bring-kid-${lang}-956x440.png` });
    expect(await onDad).toBe(lang === 'ru' ? `Попросили Аня: ${thing}` : `Asked Аня: ${thing}`);

    // the per-sender gap (ASK_MIN_GAP_MS) is checked in tests/liveops-ask-bring.test.ts: here a screenshot alone can outlast it
    await A.browser.close();
    await B.browser.close();
  });
}
