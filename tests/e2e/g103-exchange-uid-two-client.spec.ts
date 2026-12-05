/* G103 two-client: A offers graded axe from TF_TEST give?uid, both Confirm → B gets same uid/g/dur.
   Real CDP taps @956x440. Needs build:server with WE10b give?uid. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3894;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const UID = 'u-axe-g103';
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g103-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const when = (page: Page, expr: string, timeout = 60_000) =>
  page.waitForFunction(`(() => { const tf = window.__tf; try { return !!(${expr}); } catch { return false; } })()`, null, { timeout }).catch((e) => {
    throw new Error(`waiting for: ${expr}\n${e}`);
  });
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
interface Phone {
  page: Page;
  cdp: any;
  id: string;
  browser: any;
}

async function unblock(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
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
async function tapSel(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { timeout: 30_000 });
  await p.page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(120);
  await tap(p.cdp, await centerOf(p.page, sel), 70);
  await p.page.waitForTimeout(220);
}
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G103: give?uid axe survives two-client exchange', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g103', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const p of [A0.page, B0.page]) await forceAdult(p);

  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A0.page, 'tf.net.room.code')) as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  const A: Phone = { page: A0.page, cdp: A0.cdp, id: (await ev(A0.page, 'tf.net.playerId')) as string, browser: A0.browser };
  const B: Phone = { page: B0.page, cdp: B0.cdp, id: (await ev(B0.page, 'tf.net.playerId')) as string, browser: B0.browser };
  rec('two adults joined', !!code && A.id !== B.id, JSON.stringify({ code, A: A.id, B: B.id }));

  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z }))`)) as Array<{
    id: string;
    x: number;
    z: number;
  }>;
  const v0 = vs[0]!;
  await api(`place?room=${code}&id=${A.id}&x=${v0.x + 1}&z=${v0.z}`);
  await api(`place?room=${code}&id=${B.id}&x=${v0.x + 2}&z=${v0.z}`);
  await when(A.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 1}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  await when(B.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 2}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);

  const give = await api(`give?room=${code}&id=${A.id}&item=axe&uid=${UID}&g=3&dur=44&by=mom`);
  rec('give?uid ok', give?.ok === true, JSON.stringify(give));
  await api(`coins?room=${code}&id=${B.id}&n=40`);
  await when(A.page, `tf.state.inventory.some(r => r.uid==='${UID}' && r.g===3 && r.dur===44)`, 45_000);
  await when(B.page, `tf.state.coins >= 30`, 30_000);
  const axeA = (await ev(A.page, `tf.state.inventory.find(r => r.uid==='${UID}')`)) as { uid?: string; g?: number; dur?: number; by?: string } | null;
  rec('A bag has graded axe', !!axeA && axeA.g === 3 && axeA.dur === 44, JSON.stringify(axeA));

  await when(A.page, `!!document.querySelector('#tf-exch-chip') && !document.querySelector('#tf-exch-chip').hidden`, 30_000);
  await tapSel(A, '#tf-exch-chip');
  await when(A.page, `!document.getElementById('tf-exch')?.hidden`, 15_000);
  await tapSel(A, `[data-ex="invite"][data-id="${B.id}"]`);
  await when(A.page, `!!Object.keys(tf.state.market?.trades||{}).length`, 20_000);
  rec('Invite opens trade', true);

  await when(B.page, `!!Object.keys(tf.state.market?.trades||{}).length`, 30_000);
  const bOpen = await ev(B.page, `!document.getElementById('tf-exch')?.hidden`);
  if (!bOpen) await tapSel(B, '#tf-exch-chip');
  await when(B.page, `!document.getElementById('tf-exch')?.hidden`, 15_000);

  await A.page.waitForSelector(`[data-ex="uid"][data-id="${UID}"]`, { timeout: 20_000 });
  await tapSel(A, `[data-ex="uid"][data-id="${UID}"]`);
  await when(A.page, `(Object.values(tf.state.market.trades)[0].offer['${A.id}']?.uids||[]).includes('${UID}')`, 20_000);
  const offered = (await ev(
    A.page,
    `Object.values(tf.state.market.trades)[0].offer['${A.id}']`,
  )) as { uids?: string[]; view?: Array<{ uid?: string; g?: number; dur?: number }> };
  rec(
    'A offer includes uid snapshot',
    !!offered.uids?.includes(UID) && !!offered.view?.some((v) => v.uid === UID && v.g === 3 && v.dur === 44),
    JSON.stringify(offered),
  );
  await A.page.screenshot({ path: 'docs/shots/g103/956x440-en-A-uid-offer.png' });

  // B offers a few coins so the trade is mutual
  for (let i = 0; i < 2; i++) await tapSel(B, '[data-ex="coin"][data-d="5"]');
  await when(B.page, `(Object.values(tf.state.market.trades)[0].offer['${B.id}']?.coins||0) >= 10`, 20_000);

  await tapSel(A, '[data-ex="ok"]');
  await when(A.page, `!!Object.values(tf.state.market.trades)[0]?.ok?.['${A.id}']`, 15_000);
  await tapSel(B, '[data-ex="ok"]');
  await when(A.page, `!Object.keys(tf.state.market?.trades||{}).length`, 45_000);
  await when(B.page, `!Object.keys(tf.state.market?.trades||{}).length`, 45_000);

  await when(B.page, `tf.state.inventory.some(r => r.uid==='${UID}')`, 45_000);
  const axeB = (await ev(B.page, `tf.state.inventory.find(r => r.uid==='${UID}')`)) as {
    uid?: string;
    g?: number;
    dur?: number;
    by?: string;
    id?: string;
  } | null;
  const goneA = (await ev(A.page, `!tf.state.inventory.some(r => r.uid==='${UID}')`)) as boolean;
  rec('A no longer has uid', goneA);
  rec(
    'B has same uid/g/dur',
    !!axeB && axeB.uid === UID && axeB.g === 3 && axeB.dur === 44 && axeB.id === 'axe',
    JSON.stringify(axeB),
  );
  await B.page.screenshot({ path: 'docs/shots/g103/956x440-en-B-uid-received.png' });

  writeFileSync(
    'docs/qa/g103-exchange-uid-two-client.json',
    JSON.stringify({ rows, code, give, axeA, offered, axeB, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A.browser.close();
  await B.browser.close();
});
