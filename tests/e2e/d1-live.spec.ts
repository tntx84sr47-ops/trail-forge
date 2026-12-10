/* D1 — Multiplayer Live: two phones against the Cloudflare worker (wrangler dev locally and in CI).
   TF_SERVER=ws://127.0.0.1:8787/tf-ws npx playwright test tests/e2e/d1-live.spec.ts --workers=1
   Needs a server on :8791 by default: wrangler dev, or `PORT=8791 TF_TEST=1 node server/dist/tf2.mjs` (npm run build:server). */
import { test, expect } from '@playwright/test';
import { chromium } from '@playwright/test';
import { launch, tap, centerOf, SWIFT, APP } from './helpers/touch';
import { fingerWalk } from './helpers/finger-walk'; // ==== LIVEOPS ==== online walking needs a real finger

const SERVER = process.env.TF_SERVER ?? 'ws://127.0.0.1:8791/tf-ws';
const HTTP = SERVER.replace(/^ws/, 'http').replace(/\/tf-ws$/, '');
const Q = `?gpu=1&server=${encodeURIComponent(SERVER)}`;
const K = process.env.CI ? 3 : 1; // the GitHub runner is ~2-3x slower than a dev machine (Nightly live)


/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

async function ready(page: any) {
  await page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 120_000 * K });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
  });
}

/** A phone that opens an invite link: no scripted steps, the page joins the room and reloads by itself. */
async function openLink(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp };
}

async function openTogether(p: { page: any; cdp: any }) {
  await tap(p.cdp, await centerOf(p.page, '[data-act="menu"]'), 90);
  await p.page.waitForSelector('[data-m="together"]', { timeout: 20_000 * K });
  await tap(p.cdp, await centerOf(p.page, '[data-m="together"]'), 90);
  await p.page.waitForSelector('#tgCode, #tgCodeBig', { timeout: 20_000 * K });
}

test('D1: /health tells the protocol and the commit', async ({ request }) => {
  const r = await request.get(HTTP + '/health');
  expect(r.ok()).toBe(true);
  const j = await r.json();
  expect(j.protocol).toBe(2);
  expect(typeof j.commit).toBe('string');
  expect(j.maxPlayers).toBe(4);
});

test('D1: create room, join by link, see movement, claim Jacqueline, reconnect after a drop', async () => {
  test.setTimeout(600_000 * K);
  const A = await launch({ width: 844, height: 390 }, Q);
  await openTogether(A);
  // real finger taps: Create → big 6-char code → Share (navigator.share gets the ?room= link)
  await tap(A.cdp, await centerOf(A.page, '[data-tg="family"]'), 90);
  // the page reloads once into the server's world and comes back on the Together panel with the code
  await ready(A.page);
  await A.page.waitForSelector('#tgCodeBig', { timeout: 60_000 * K });
  await A.page.evaluate(() => {
    (navigator as any).share = async (d: unknown) => ((window as any).__shared = d);
  });
  const code = (await A.page.textContent('#tgCodeBig'))!.trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await A.page.screenshot({ path: 'docs/shots/D1-host-room-code-land.png' });
  await A.page.locator('[data-tg="share"]').scrollIntoViewIfNeeded();
  const share = await centerOf(A.page, '[data-tg="share"]');
  const box = await A.page.evaluate(() => document.querySelector('[data-tg="share"]')!.getBoundingClientRect().height);
  expect(box).toBeGreaterThanOrEqual(44);
  await tap(A.cdp, share, 90);
  await A.page.waitForFunction(() => !!(window as any).__shared, null, { timeout: 5000 * K });
  const shared = await A.page.evaluate(() => (window as any).__shared);
  expect(shared.url).toContain('room=' + code);

  // the second phone opens the invite link and lands in the room with no typing
  const B = await openLink(Q + '&room=' + code);
  await ready(B.page);
  await A.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 60_000 * K });
  expect(await tf(B.page, 'tf.net.room.code')).toBe(code);
  expect(await B.page.evaluate(() => location.search.includes('room='))).toBe(false);
  const bId = await tf(B.page, 'tf.net.playerId');

  // B closes the panel (the invite left it open) and walks → A sees B's server position move
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await A.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await B.page.waitForTimeout(500);
  const p0 = await tf(A.page, `(tf.remotePlayers().find(q => q.id === '${bId}') || {x:0,z:0})`);
  const deadline = Date.now() + 90_000;
  let moved = 0;
  while (moved < 1.5) {
    await fingerWalk(B.page, B.cdp, null, 0, 1500); // a real finger on the stick (a scripted 'move' is overwritten online)
    const r = await tf(A.page, `(tf.remotePlayers().find(q => q.id === '${bId}') || null)`);
    if (r) moved = Math.hypot(r.x - p0.x, r.z - p0.z);
    expect(Date.now()).toBeLessThan(deadline);
  }

  // B takes the Jacqueline role with a finger tap in the Together panel
  await openTogether(B);
  await B.page.waitForSelector('[data-tg="claim"]', { timeout: 30_000 * K });
  await B.page.locator('[data-tg="claim"]').scrollIntoViewIfNeeded();
  await B.page.screenshot({ path: 'docs/shots/D1-guest-together-land.png' });
  await tap(B.cdp, await centerOf(B.page, '[data-tg="claim"]'), 90);
  await A.page.waitForFunction(() => (window as any).__tf.net.room?.companions?.jacqueline?.controller === 'player', null, { timeout: 60_000 * K });
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

  // the connection drops (sleeping phone): same token, same room, no lost progress
  const token = await B.page.evaluate(() => localStorage.getItem('tf_token'));
  const pos = await tf(B.page, 'JSON.stringify(tf.state.player.position)');
  await B.page.evaluate(() => (window as any).__tf.net.sock.close());
  await B.page.waitForFunction(() => (window as any).__tf.net.status !== 'online', null, { timeout: 10_000 * K }).catch(() => {});
  await B.page.waitForFunction(() => (window as any).__tf.net.status === 'online' && !!(window as any).__tf.net.room, null, { timeout: 60_000 * K });
  expect(await B.page.evaluate(() => localStorage.getItem('tf_token'))).toBe(token);
  expect(await tf(B.page, 'tf.net.playerId')).toBe(bId);
  expect(await tf(B.page, 'tf.net.room.code')).toBe(code);
  await A.page.waitForFunction((id: string) => (window as any).__tf.net.room.members.find((m: any) => m.id === id)?.online === true, bId, { timeout: 30_000 * K });
  const pos2 = JSON.parse(await tf(B.page, 'JSON.stringify(tf.state.player.position)'));
  expect(Math.hypot(pos2.x - JSON.parse(pos).x, pos2.z - JSON.parse(pos).z)).toBeLessThan(4);

  await A.browser.close();
  await B.browser.close();
});

test('D1: server unreachable → a clear message and the game goes on alone', async () => {
  test.setTimeout(240_000 * K);
  const A = await launch({ width: 844, height: 390 }, '?gpu=1&server=' + encodeURIComponent('ws://127.0.0.1:1/tf-ws'));
  await openTogether(A);
  await tap(A.cdp, await centerOf(A.page, '[data-tg="family"]'), 90);
  await A.page.waitForSelector('.tg-err', { timeout: 60_000 * K });
  const msg = (await A.page.textContent('.tg-err')) ?? '';
  expect(msg.length).toBeGreaterThan(10);
  expect(await tf(A.page, 'tf.net.status')).toBe('idle');
  expect(await tf(A.page, 'tf.state.vitals.hp > 0')).toBe(true);
  await A.browser.close();
});
