/* G105 two-client parcel uid: A sends graded axe via give?uid, B claims same uid/g/dur/by.
   Real CDP taps @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3896;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const UID = 'u-axe-g105';
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g105-')) },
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
  await closeTogether(page); // joining a room opens the Together panel, which hides the near-dock chips
}
async function tapSel(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { timeout: 30_000 });
  await p.page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await settled(p.page, sel); // the sheet may still be sliding in / scrolling: tap where the button really is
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

test('G105: A sends uid axe parcel, B claims same grade', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g105', { recursive: true });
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
  await api(`place?room=${code}&id=${B.id}&x=${v0.x + 3}&z=${v0.z}`);
  await when(A.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 1}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  await when(B.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 3}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);

  await api(`coins?room=${code}&id=${A.id}&n=50`);
  const give = await api(`give?room=${code}&id=${A.id}&item=axe&uid=${UID}&g=4&dur=33&by=sis`);
  rec('give?uid ok', give?.ok === true, JSON.stringify(give));
  await when(A.page, `tf.state.coins >= 20`, 30_000);
  await when(A.page, `tf.state.inventory.some(r => r.uid==='${UID}' && r.g===4 && r.dur===33)`, 45_000);

  await when(A.page, `!!document.querySelector('#tf-parcel-chip') && !document.querySelector('#tf-parcel-chip').hidden`, 30_000);
  await tapSel(A, '#tf-parcel-chip');
  await when(A.page, `!document.getElementById('tf-parcel')?.hidden`, 15_000);
  await tapSel(A, `[data-pv="to"][data-id="${B.id}"]`);
  await A.page.waitForSelector(`[data-pv="uid"][data-id="${UID}"]`, { timeout: 20_000 });
  await tapSel(A, `[data-pv="uid"][data-id="${UID}"]`);
  const coinsA0 = (await ev(A.page, 'tf.state.coins')) as number;
  await tapSel(A, '[data-pv="send"]');
  await when(A.page, `(tf.state.market?.parcels ?? []).some(p => p.to === '${B.id}' && p.row?.uid === '${UID}')`, 45_000);
  const sent = (await ev(
    A.page,
    `({ coins: tf.state.coins, gone: !tf.state.inventory.some(r=>r.uid==='${UID}'), parcel: (tf.state.market.parcels||[]).find(p=>p.row?.uid==='${UID}') })`,
  )) as { coins: number; gone: boolean; parcel?: { row?: { uid?: string; g?: number; dur?: number; by?: string } } };
  rec(
    'A Send parks uid parcel',
    sent.gone && sent.coins === coinsA0 - 2 && sent.parcel?.row?.uid === UID && sent.parcel.row.g === 4 && sent.parcel.row.dur === 33,
    JSON.stringify({ coinsA0, sent }),
  );
  await A.page.screenshot({ path: 'docs/shots/g105/956x440-en-A-uid-sent.png' });

  await when(B.page, `(tf.state.market?.parcels ?? []).some(p => p.to === tf.state.activeId && p.row?.uid === '${UID}')`, 60_000);
  await when(B.page, `!!document.querySelector('#tf-parcel-chip') && !document.querySelector('#tf-parcel-chip').hidden`, 30_000);
  await tapSel(B, '#tf-parcel-chip');
  await when(B.page, `!document.getElementById('tf-parcel')?.hidden`, 15_000);
  await when(B.page, `!!document.querySelector('[data-pv="claim"]')`, 30_000);
  await tapSel(B, '[data-pv="claim"]');
  await when(B.page, `tf.state.inventory.some(r => r.uid==='${UID}')`, 45_000);
  const got = (await ev(
    B.page,
    `({ axe: tf.state.inventory.find(r=>r.uid==='${UID}'), waiting: (tf.state.market.parcels||[]).filter(p => p.to === tf.state.activeId).length })`,
  )) as { axe?: { uid?: string; g?: number; dur?: number; by?: string; id?: string }; waiting: number };
  rec(
    'B Claim same uid/g/dur/by',
    !!got.axe && got.axe.g === 4 && got.axe.dur === 33 && got.axe.by === 'sis' && got.waiting === 0,
    JSON.stringify(got),
  );
  await B.page.screenshot({ path: 'docs/shots/g105/956x440-en-B-uid-claimed.png' });

  writeFileSync(
    'docs/qa/g105-parcel-uid-two-client.json',
    JSON.stringify({ rows, code, give, sent, got, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A.browser.close();
  await B.browser.close();
});
