/* CQ4 — two phones (host + guest, two browser contexts) fight one server-owned boss; the guest's phone drops mid-fight
   (its page closes), the host finishes the boss, the guest comes back (same phone storage, new page = app relaunch).
   The finish pays each member exactly once: the guest's trophy lands in the sleeping slice while away and is still one
   after the return; the host's loot lies in piles that only the host owns; the arena counts one finish.
   956x440, real CDP taps on Strike. The server's bar is lowered through the TF_TEST hook so the finish takes a few taps
   (Tinnik has 3000+ hp for a party of two). Needs `npm run build:server` (server runs with TF_TEST=1). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, APP } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3891;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VP = { width: 956, height: 440 };
const ARENA = { x: 255, z: -195 }; // boss_tinnik (data/arenas.json)
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-cq4-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const boss = (page: Page) => page.evaluate(() => (window as any).__tf.state.combat?.bosses?.find((b: any) => b.id === 'boss_tinnik') ?? null);
async function until(fn: () => Promise<boolean>, what: string, ms = 30_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`timed out: ${what}`);
}

async function closePanel(page: Page, cdp: any) {
  for (let i = 0; i < 3; i++) {
    const open = await page.evaluate(() => !(document.getElementById('panel') as HTMLElement).hidden);
    if (!open) return;
    await tap(cdp, await centerOf(page, '#panel .pn-x'));
    await page.waitForTimeout(400);
  }
}
async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
}

test('CQ4 coop: the guest drops mid-fight, comes back, the finish pays each member once @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const A = await launch(VP, QUERY);
  const B = await launch(VP, QUERY);
  const hide = '.q1-scene{display:none!important}'; // the prologue card covers the Fire orb at 956x440 (as in b1-coop-boss)
  for (const x of [A, B]) {
    await x.page.addStyleTag({ content: hide });
    x.page.on('pageerror', (e) => errors.push(String(e)));
    await x.page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult')); // Hardcore rooms: adults
  }
  await ev(A.page, `tf.net.createRoom('hardcore', { pin: '2468' })`);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A.page, 'tf.net.room.code')) as string;
  await ev(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A.page, B.page]) await ready(p);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.members.length === 2, null, { timeout: 30_000 });
  for (const x of [A, B]) await closePanel(x.page, x.cdp);
  const host = (await ev(A.page, 'tf.net.playerId')) as string;
  const guest = (await ev(B.page, 'tf.net.playerId')) as string;
  expect(host).not.toBe(guest);
  const probe = (q = '') => api(`boss?room=${code}&boss=boss_tinnik${q}`);

  // Both walk into Tinnik's arena: the server spawns him, both replicas see the same boss.
  // K16: the host walks in first (Tinnik arrives scaled for one), the guest follows a moment later — inside the 5 s grace
  // window, so the bar grows once to the party of two (2280 → 3420), never down after that
  await api(`place?room=${code}&id=${host}&x=${ARENA.x - 14}&z=${ARENA.z}`);
  await until(async () => !!(await probe()).boss, 'boss arrives for the host');
  const solo = (await probe()).boss!.barMax;
  await api(`place?room=${code}&id=${guest}&x=${ARENA.x - 14}&z=${ARENA.z + 3}`);
  await until(async () => (await probe()).boss!.barMax > solo, 'bar re-scaled for the late guest', 10_000);
  const duo = (await probe()).boss!.barMax;
  console.log('K16 party grace: bar', solo, '->', duo);
  expect(duo).toBe(Math.round(solo * 1.5));
  for (const p of [A.page, B.page]) await p.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 60_000 });

  /** Stand 2.2 m from the boss facing it until Strike shows, then one real tap; true when the server bar dropped. */
  const strike = async (me: typeof A, id: string, side: number) => {
    for (let tries = 0; tries < 6; tries++) {
      const b = await boss(me.page);
      if (!b || b.mode === 'defeated') return true;
      const x = b.x + side * 2.2;
      const yaw = Math.atan2(b.x - x, 0);
      await api(`place?room=${code}&id=${id}&x=${x}&z=${b.z}&yaw=${yaw}`);
      await me.page.evaluate((y) => (window as any).__tf.command({ type: 'look', yaw: y, pitch: -0.15 }), yaw);
      const shown = await me.page
        .waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 8_000 })
        .then(() => true)
        .catch(() => false);
      if (!shown) continue;
      const before = (await probe()).boss?.bar ?? 0;
      await tap(me.cdp, await centerOf(me.page, '#b1Strike'));
      const hit = await until(async () => ((await probe()).boss?.bar ?? before) < before || (await probe()).boss?.mode === 'defeated', 'bar drop', 6_000)
        .then(() => true)
        .catch(() => false);
      if (hit) return true;
    }
    return false;
  };
  expect(await strike(A, host, -1)).toBe(true);
  expect(await strike(B, guest, 1)).toBe(true);
  const mid = await probe();
  expect(mid.boss?.mode).not.toBe('defeated');
  expect(mid.members[guest].gear).toBe(0);
  console.log('CQ4 coop: both hit, bar', mid.boss?.bar, '/', mid.boss?.barMax);

  // The guest's phone drops (app closed): the server marks the member offline, the fight goes on.
  // A phone saves when the app goes to the background (pagehide → autosave mirror, synchronous); without it the relaunch
  // could say hello with the default profile and a Hardcore room would rightly refuse it.
  await B.page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  // a phone browser that restores the killed tab keeps its sessionStorage (the online world + identity the room was joined with)
  const session = (await B.page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(sessionStorage))))) as string;
  console.log('CQ4 coop: guest session keys', Object.keys(JSON.parse(session)).join(','));
  await B.page.close({ runBeforeUnload: true });
  await until(async () => (await probe()).members[guest]?.online === false, 'guest offline on the server');
  expect((await probe()).boss?.mode).not.toBe('defeated');

  // The host finishes the boss (bar lowered by the test hook, then real taps).
  await probe('&bar=20');
  for (let i = 0; i < 8 && (await probe()).boss?.mode !== 'defeated'; i++) await strike(A, host, -1);
  await until(async () => (await probe()).wins === 1, 'one finish');
  const done = await probe();
  console.log('CQ4 coop: finish', JSON.stringify(done));
  expect(done.members[guest].online).toBe(false);
  expect(done.members[guest].gear).toBe(1); // the trophy waits in the sleeping slice
  expect(done.members[host].piles).toBeGreaterThan(0); // the host's loot lies at the boss, owned by the host
  expect(done.members[guest].piles).toBe(0);
  await A.page.waitForTimeout(600);
  await A.page.screenshot({ path: 'docs/shots/cq4-coop-finish-host-956x440.png' });

  // The guest comes back: same phone storage (tab restored), a fresh page resumes the saved room.
  const page2 = await B.context.newPage();
  page2.on('pageerror', (e) => errors.push(String(e)));
  const wsLog: string[] = [];
  page2.on('websocket', (ws) => {
    ws.on('framesent', (f) => wsLog.push('> ' + String(f.payload).slice(0, 160)));
    ws.on('framereceived', (f) => wsLog.push('< ' + String(f.payload).slice(0, 160)));
  });
  await page2.addInitScript((ss: string) => {
    for (const [k, v] of Object.entries(JSON.parse(ss) as Record<string, string>)) if (sessionStorage.getItem(k) === null) sessionStorage.setItem(k, v);
  }, session);
  await page2.addInitScript(() => {
    // every toast as it appears (each lives 3 s)
    const w = window as any;
    w.__toasts = [];
    const hook = () => {
      const el = document.getElementById('toastStack');
      if (!el) return void setTimeout(hook, 200);
      new MutationObserver((ms) => {
        for (const m of ms) for (const n of m.addedNodes) w.__toasts.push((n as HTMLElement).textContent ?? '');
      }).observe(el, { childList: true });
    };
    hook();
  });
  await page2.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  await page2.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 120_000 });
  await page2.addStyleTag({ content: hide });
  await ready(page2).catch(async (e) => {
    console.log('CQ4 coop: resume diag', JSON.stringify(await page2.evaluate(() => {
      const tf = (window as any).__tf;
      return { ws: (window as any).__x, status: tf.net?.status, room: localStorage.getItem('tf_room'), token: !!localStorage.getItem('tf_token'), online: !!tf.online, stats: tf.online?.stats ?? null };
    })));
    console.log('CQ4 coop: ws', JSON.stringify(wsLog.slice(0, 12)));
    throw e;
  });
  expect(await ev(page2, 'tf.net.playerId')).toBe(guest);
  await until(async () => (await probe()).members[guest]?.online === true, 'guest online again');
  const cdp2 = await B.context.newCDPSession(page2);
  await closePanel(page2, cdp2);
  // The guest's own replica shows the one trophy row; nothing is paid again on the return.
  await page2.waitForFunction((g) => ((window as any).__tf.state.inventory as any[]).filter((r) => r.uid && r.by === g && r.g !== undefined).length === 1, guest, { timeout: 30_000 });
  // CQ4-5: and is told why: "while you were away your party dealt with the boss" + the trophy toast
  await page2.waitForFunction(() => /While you were away|Пока тебя не было/.test(document.getElementById('toastStack')?.textContent ?? ''), null, { timeout: 30_000, polling: 50 });
  await page2.screenshot({ path: 'docs/shots/cq4-coop-return-guest-956x440.png' });
  const told = await page2.evaluate(() => (window as any).__toasts as string[]);
  console.log('CQ4 coop: guest toasts', JSON.stringify(told));
  expect(told.join(' ')).toMatch(/trophy|Трофей/i);
  await page2.waitForTimeout(3000);
  const after = await probe();
  console.log('CQ4 coop: after return', JSON.stringify(after));
  expect(after.wins).toBe(1);
  expect(after.members[guest].gear).toBe(1);
  expect(after.members[guest].coins).toBe(done.members[guest].coins);
  expect(after.members[guest].piles).toBe(0);

  expect(errors).toEqual([]);
  await A.browser.close();
  await B.browser.close();
});
