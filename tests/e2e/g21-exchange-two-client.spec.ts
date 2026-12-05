/* G21 two-client P2P exchange: A invites B, both offer, both Confirm → wood/coins swap.
   Real CDP taps @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3886;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g21-')) },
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
  await p.page.waitForTimeout(200);
}
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G21: A invites B, both confirm exchange', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g21', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  await forceAdult(A0.page);
  await forceAdult(B0.page);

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
  rec('two clients joined', !!code && A.id !== B.id, JSON.stringify({ code, A: A.id, B: B.id }));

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

  await api(`give?room=${code}&id=${A.id}&item=wood&qty=10`);
  await api(`coins?room=${code}&id=${B.id}&n=50`);
  await when(A.page, `tf.state.inventory.some(r => r.id==='wood' && r.qty>=10)`, 30_000);
  await when(B.page, `tf.state.coins >= 40`, 30_000);

  await when(A.page, `!!document.querySelector('#tf-exch-chip') && !document.querySelector('#tf-exch-chip').hidden`, 30_000);
  await tapSel(A, '#tf-exch-chip');
  await when(A.page, `!document.getElementById('tf-exch')?.hidden`, 15_000);
  await tapSel(A, `[data-ex="invite"][data-id="${B.id}"]`);
  await when(A.page, `!!Object.keys(tf.state.market?.trades||{}).length`, 20_000);
  const opened = (await ev(A.page, `Object.keys(tf.state.market.trades).length`)) as number;
  rec('A Invite opens exchange', opened >= 1, String(opened));
  await A.page.screenshot({ path: 'docs/shots/g21/956x440-en-A-open.png' });

  await when(B.page, `!!Object.keys(tf.state.market?.trades||{}).length`, 30_000);
  await when(B.page, `!!document.querySelector('#tf-exch-chip') && !document.querySelector('#tf-exch-chip').hidden`, 30_000);
  const bOpen = await ev(B.page, `!document.getElementById('tf-exch')?.hidden`);
  if (!bOpen) await tapSel(B, '#tf-exch-chip');
  await when(B.page, `!document.getElementById('tf-exch')?.hidden`, 15_000);

  // A offers 5 wood
  for (let i = 0; i < 5; i++) await tapSel(A, '[data-ex="add"][data-item="wood"]');
  await when(A.page, `(Object.values(tf.state.market.trades)[0].offer['${A.id}']?.items?.wood||0) >= 5`, 20_000);
  // B offers 10 coins
  for (let i = 0; i < 2; i++) await tapSel(B, '[data-ex="coin"][data-d="5"]');
  await when(B.page, `(Object.values(tf.state.market.trades)[0].offer['${B.id}']?.coins||0) >= 10`, 20_000);

  const woodA0 = (await ev(A.page, `tf.state.inventory.filter(r=>r.id==='wood'&&!r.uid).reduce((a,r)=>a+r.qty,0)`)) as number;
  const coinsB0 = (await ev(B.page, `tf.state.coins`)) as number;
  const coinsA0 = (await ev(A.page, `tf.state.coins`)) as number;
  const woodB0 = (await ev(B.page, `tf.state.inventory.filter(r=>r.id==='wood'&&!r.uid).reduce((a,r)=>a+r.qty,0)`)) as number;

  await tapSel(A, '[data-ex="ok"]');
  await when(A.page, `!!Object.values(tf.state.market.trades)[0]?.ok?.['${A.id}']`, 15_000);
  await tapSel(B, '[data-ex="ok"]');
  await when(A.page, `!Object.keys(tf.state.market?.trades||{}).length`, 30_000);
  await when(B.page, `!Object.keys(tf.state.market?.trades||{}).length`, 30_000);

  const after = (await ev(
    A.page,
    `({
      woodA: tf.state.inventory.filter(r=>r.id==='wood'&&!r.uid).reduce((a,r)=>a+r.qty,0),
      coinsA: tf.state.coins
    })`,
  )) as { woodA: number; coinsA: number };
  const afterB = (await ev(
    B.page,
    `({
      woodB: tf.state.inventory.filter(r=>r.id==='wood'&&!r.uid).reduce((a,r)=>a+r.qty,0),
      coinsB: tf.state.coins
    })`,
  )) as { woodB: number; coinsB: number };
  rec(
    'swap: A −5 wood +10 coins, B +5 wood −10 coins',
    after.woodA === woodA0 - 5 &&
      after.coinsA === coinsA0 + 10 &&
      afterB.woodB === woodB0 + 5 &&
      afterB.coinsB === coinsB0 - 10,
    JSON.stringify({ woodA0, coinsA0, woodB0, coinsB0, after, afterB }),
  );
  await B.page.screenshot({ path: 'docs/shots/g21/956x440-en-B-done.png' });

  writeFileSync(
    'docs/qa/g21-exchange-two-client.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A0.browser.close();
  await B0.browser.close();
});
