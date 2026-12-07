/* G14 two-client: A posts a work order (escrow), B delivers wood via the board Deliver control.
   Real CDP taps @956x440. Needs `npm run build:server` first (TF_TEST=1 hooks). Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3881;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g14-')) },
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
  await settled(p.page, sel); // the sheet may still be sliding in / scrolling
  await tap(p.cdp, await centerOf(p.page, sel), 70);
  await p.page.waitForTimeout(150);
}

test('G14 two-client: A posts, B delivers on the board', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g14', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };
  const errors: string[] = [];

  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const x of [A0, B0]) x.page.on('pageerror', (e) => errors.push(String(e)));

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
  rec('two clients joined family room', !!code && !!A.id && !!B.id && A.id !== B.id, JSON.stringify({ code, A: A.id, B: B.id }));

  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z }))`)) as Array<{
    id: string;
    x: number;
    z: number;
  }>;
  const v0 = vs[0]!;
  for (const [p, dx] of [
    [A, 1],
    [B, 3],
  ] as const) {
    await api(`place?room=${code}&id=${p.id}&x=${v0.x + dx}&z=${v0.z}`);
    await when(p.page, `Math.hypot(tf.state.player.position.x - ${v0.x + dx}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  }
  await api(`coins?room=${code}&id=${A.id}&n=500`);
  await api(`coins?room=${code}&id=${B.id}&n=50`);
  await api(`give?room=${code}&id=${B.id}&item=wood&qty=40`);
  await when(A.page, `tf.state.coins >= 400`, 30_000);
  await when(B.page, `tf.state.inventory.some(s => s.id === 'wood' && s.qty >= 10)`, 60_000);

  // A posts via board chip
  await when(A.page, `!!document.querySelector('#tf-board-chip') && !document.querySelector('#tf-board-chip').hidden`, 30_000);
  await tapSel(A, '#tf-board-chip');
  await when(A.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  await tapSel(A, '[data-wo="item"][data-id="wood"]');
  await tapSel(A, '[data-wo="qty"][data-n="10"]');
  await tapSel(A, '[data-wo="pay"][data-n="4"]');
  const coinsA0 = (await ev(A.page, 'tf.state.coins')) as number;
  await tapSel(A, '[data-wo="post"]');
  await when(A.page, `(tf.state.market?.wo?.orders?.length ?? 0) >= 1`, 30_000);
  const posted = (await ev(A.page, `({ coins: tf.state.coins, n: tf.state.market.wo.orders.length, o: tf.state.market.wo.orders[0] })`)) as any;
  rec(
    'A Post escrows pay',
    posted.n === 1 && posted.coins === coinsA0 - posted.o.esc && posted.o.item === 'wood',
    JSON.stringify({ coinsA0, posted }),
  );
  await A.page.screenshot({ path: 'docs/shots/g14/956x440-en-two-A-posted.png' });

  // B sees open order and Delivers
  await when(B.page, `(tf.state.market?.wo?.orders?.length ?? 0) >= 1`, 60_000);
  await when(B.page, `!!document.querySelector('#tf-board-chip') && !document.querySelector('#tf-board-chip').hidden`, 30_000);
  await tapSel(B, '#tf-board-chip');
  await when(B.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  await when(B.page, `!!document.querySelector('[data-wo="deliver"]')`, 30_000);
  const woodB0 = (await ev(B.page, `tf.state.inventory.filter(s => s.id === 'wood' && !s.uid).reduce((a,s)=>a+s.qty,0)`)) as number;
  const coinsB0 = (await ev(B.page, 'tf.state.coins')) as number;
  await tapSel(B, '[data-wo="deliver"]');
  await when(B.page, `(tf.state.market?.wo?.orders?.[0]?.filled ?? 0) >= 5`, 30_000);
  const after = (await ev(
    B.page,
    `({
      wood: tf.state.inventory.filter(s => s.id === 'wood' && !s.uid).reduce((a,s)=>a+s.qty,0),
      coins: tf.state.coins,
      filled: tf.state.market.wo.orders[0].filled,
      box: (tf.state.market.wo.box?.['${A.id}']?.[tf.state.villages[0].id]?.wood) ?? 0
    })`,
  )) as any;
  // Panel delivers min(can,5); pay 4 → +20 coins; A's box +5
  rec(
    'B Deliver pays B and fills A box',
    after.wood === woodB0 - 5 && after.coins === coinsB0 + 20 && after.filled === 5 && after.box === 5,
    JSON.stringify({ woodB0, coinsB0, after }),
  );
  await B.page.screenshot({ path: 'docs/shots/g14/956x440-en-two-B-delivered.png' });

  // A claims box
  await when(A.page, `((tf.state.market.wo.box?.['${A.id}']?.[tf.state.villages[0].id]?.wood) ?? 0) >= 5`, 30_000);
  // reopen board if closed
  const aOpen = await ev(A.page, `!document.getElementById('tf-board')?.hidden`);
  if (!aOpen) {
    await tapSel(A, '#tf-board-chip');
    await when(A.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  }
  const woodA0 = (await ev(A.page, `tf.state.inventory.filter(s => s.id === 'wood' && !s.uid).reduce((a,s)=>a+s.qty,0)`)) as number;
  await tapSel(A, '[data-wo="claim"]');
  await when(A.page, `tf.state.inventory.filter(s => s.id === 'wood' && !s.uid).reduce((a,s)=>a+s.qty,0) >= ${woodA0 + 5}`, 30_000);
  const claimed = (await ev(
    A.page,
    `({ wood: tf.state.inventory.filter(s => s.id === 'wood' && !s.uid).reduce((a,s)=>a+s.qty,0), box: (tf.state.market.wo.box?.['${A.id}']?.[tf.state.villages[0].id]?.wood) ?? 0 })`,
  )) as any;
  rec('A Claim takes wood from box', claimed.wood === woodA0 + 5 && claimed.box === 0, JSON.stringify({ woodA0, claimed }));

  rec('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  writeFileSync(
    'docs/qa/g14-two-client.json',
    JSON.stringify({ rows, code, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A.browser.close();
  await B.browser.close();
});
