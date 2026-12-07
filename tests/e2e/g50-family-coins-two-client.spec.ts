/* G50 two-client family coins: adult A Puts 5 coins, adult B Takes them.
   Real CDP taps @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3891;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g50-')) },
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
  await p.page.waitForTimeout(200);
}
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G50: A Puts coins into family store, B Takes them', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g50', { recursive: true });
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
  rec('two adults joined family room', !!code && A.id !== B.id, JSON.stringify({ code, A: A.id, B: B.id }));

  await api(`coins?room=${code}&id=${A.id}&n=40`);
  await when(A.page, `tf.state.coins >= 40`, 30_000);
  const coinsA0 = (await ev(A.page, `tf.state.coins`)) as number;

  await A.page.waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(A, '#tf-family-chip');
  await when(A.page, `!document.getElementById('tf-family')?.hidden`, 15_000);
  await tapSel(A, '[data-fm="put"][data-what="coins"]');
  await when(A.page, `(tf.state.market.family.coins||0) >= 5`, 20_000);
  const afterPut = (await ev(A.page, `({ coins: tf.state.coins, fam: tf.state.market.family.coins||0 })`)) as {
    coins: number;
    fam: number;
  };
  rec('A Put 5 coins into family', afterPut.fam >= 5 && afterPut.coins === coinsA0 - 5, JSON.stringify({ coinsA0, afterPut }));
  await A.page.screenshot({ path: 'docs/shots/g50/956x440-en-A-coins-put.png' });

  await when(B.page, `(tf.state.market.family.coins||0) >= 5`, 30_000);
  await B.page.waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(B, '#tf-family-chip');
  await when(B.page, `!document.getElementById('tf-family')?.hidden`, 15_000);
  const coinsB0 = (await ev(B.page, `tf.state.coins`)) as number;
  await tapSel(B, '[data-fm="take"][data-what="coins"]');
  await when(B.page, `tf.state.coins >= ${coinsB0 + 5}`, 20_000);
  const afterTake = (await ev(B.page, `({ coins: tf.state.coins, fam: tf.state.market.family.coins||0 })`)) as {
    coins: number;
    fam: number;
  };
  rec('B Take 5 coins from family', afterTake.coins === coinsB0 + 5 && afterTake.fam === 0, JSON.stringify({ coinsB0, afterTake }));
  await B.page.screenshot({ path: 'docs/shots/g50/956x440-en-B-coins-take.png' });

  writeFileSync(
    'docs/qa/g50-family-coins-two-client.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A0.browser.close();
  await B0.browser.close();
});
