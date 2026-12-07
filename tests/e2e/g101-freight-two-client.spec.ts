/* G101 two-client freight: A posts on board, B Takes + Delivers at dest.
   Real CDP taps @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3893;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g101-')) },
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
  await p.page.waitForTimeout(250);
}
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G101: A posts freight, B takes and delivers', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g101', { recursive: true });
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

  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z }))`)) as Array<{
    id: string;
    x: number;
    z: number;
  }>;
  const from = vs[0];
  const dest = vs[1];
  rec('two villages', !!from && !!dest && from.id !== dest.id, JSON.stringify({ from: from?.id, dest: dest?.id }));

  await api(`place?room=${code}&id=${A.id}&x=${from.x}&z=${from.z}`);
  await api(`place?room=${code}&id=${B.id}&x=${from.x + 2}&z=${from.z}`);
  await api(`coins?room=${code}&id=${A.id}&n=500`);
  await api(`coins?room=${code}&id=${B.id}&n=300`);
  await api(`give?room=${code}&id=${A.id}&item=wood&qty=80`);
  await when(A.page, `tf.state.coins >= 400`, 30_000);
  await when(A.page, `(tf.state.inventory.find(i=>i.id==='wood')?.qty||0) >= 30`, 30_000);
  await when(B.page, `tf.state.coins >= 200`, 30_000);

  // A: open board → Freight → post wood×30 to dest
  await when(A.page, `!document.getElementById('tf-board-chip')?.hidden`, 30_000);
  await tapSel(A, '#tf-board-chip');
  await when(A.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  await tapSel(A, '#tf-board [data-bt="freight"]');
  await A.page.waitForSelector('#tf-board [data-fr="post"]', { timeout: 15_000 });
  await tapSel(A, '#tf-board [data-fr="item"][data-id="wood"]');
  await tapSel(A, '#tf-board [data-fr="qty"][data-n="30"]');
  await tapSel(A, `#tf-board [data-fr="dest"][data-id="${dest.id}"]`);
  await A.page.waitForTimeout(300);
  const quote = (await ev(A.page, `document.querySelector('#tf-board [data-fr-quote]')?.textContent||''`)) as string;
  rec('A freight quote', /road|дорога|pay|оплата|м/.test(quote), quote.slice(0, 120));
  const woodA0 = (await ev(A.page, `tf.state.inventory.find(i=>i.id==='wood')?.qty||0`)) as number;
  const coinsA0 = (await ev(A.page, `tf.state.coins`)) as number;
  await A.page.waitForFunction(() => {
    const b = document.querySelector('#tf-board [data-fr="post"]') as HTMLButtonElement | null;
    return !!b && !b.disabled;
  }, null, { timeout: 15_000 });
  await tapSel(A, '#tf-board [data-fr="post"]');
  // Online: job may land on snap; also accept any open job (by may be net id)
  await when(A.page, `(tf.state.market.fr?.jobs||[]).some(j=>!j.hauler)`, 60_000);
  const afterPost = (await ev(
    A.page,
    `({ wood: tf.state.inventory.find(i=>i.id==='wood')?.qty||0, coins: tf.state.coins, jobs: (tf.state.market.fr?.jobs||[]).length, id: (tf.state.market.fr?.jobs||[]).find(j=>!j.hauler)?.id })`,
  )) as { wood: number; coins: number; jobs: number; id?: string };
  rec('A posted freight', afterPost.jobs >= 1 && afterPost.wood < woodA0 && afterPost.coins < coinsA0, JSON.stringify({ woodA0, coinsA0, afterPost }));
  await A.page.screenshot({ path: 'docs/shots/g101/956x440-en-A-posted.png' });

  // B: same village board → Take
  await when(B.page, `(tf.state.market.fr?.jobs||[]).some(j=>!j.hauler)`, 45_000);
  await when(B.page, `!document.getElementById('tf-board-chip')?.hidden`, 30_000);
  // close if open then reopen
  await B.page.evaluate(() => {
    const sh = document.getElementById('tf-board');
    if (sh && !sh.hidden) (sh.querySelector('[data-wo="x"],[data-fr="x"]') as HTMLElement | null)?.click();
  });
  await B.page.waitForTimeout(200);
  await tapSel(B, '#tf-board-chip');
  await when(B.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  await tapSel(B, '#tf-board [data-bt="freight"]');
  await B.page.waitForSelector('#tf-board [data-fr="take"]', { timeout: 30_000 });
  const coinsB0 = (await ev(B.page, `tf.state.coins`)) as number;
  await tapSel(B, '#tf-board [data-fr="take"]');
  await when(B.page, `(tf.state.market.fr?.jobs||[]).some(j=>j.hauler===tf.state.activeId)`, 45_000);
  const afterTake = (await ev(
    B.page,
    `({ wood: tf.state.inventory.find(i=>i.id==='wood')?.qty||0, coins: tf.state.coins, haul: (tf.state.market.fr?.jobs||[]).find(j=>j.hauler===tf.state.activeId)?.id })`,
  )) as { wood: number; coins: number; haul?: string };
  rec('B took freight', !!afterTake.haul && afterTake.wood >= 30, JSON.stringify({ coinsB0, afterTake }));
  await B.page.screenshot({ path: 'docs/shots/g101/956x440-en-B-took.png' });

  // B → dest village → Deliver
  await api(`place?room=${code}&id=${B.id}&x=${dest.x}&z=${dest.z}`);
  await when(B.page, `Math.hypot(tf.state.player.position.x-(${dest.x}), tf.state.player.position.z-(${dest.z})) < 8`, 30_000);
  await B.page.evaluate(() => {
    const sh = document.getElementById('tf-board');
    if (sh && !sh.hidden) (sh.querySelector('[data-wo="x"],[data-fr="x"]') as HTMLElement | null)?.click();
  });
  await B.page.waitForTimeout(400);
  await when(B.page, `!document.getElementById('tf-board-chip')?.hidden`, 30_000);
  await tapSel(B, '#tf-board-chip');
  await when(B.page, `!document.getElementById('tf-board')?.hidden`, 15_000);
  await tapSel(B, '#tf-board [data-bt="freight"]');
  await B.page.waitForSelector('#tf-board [data-fr="deliver"]', { timeout: 30_000 });
  const coinsB1 = (await ev(B.page, `tf.state.coins`)) as number;
  await tapSel(B, '#tf-board [data-fr="deliver"]');
  await when(B.page, `(tf.state.market.fr?.jobs||[]).every(j=>j.hauler!==tf.state.activeId)`, 45_000);
  const afterDel = (await ev(
    B.page,
    `({ wood: tf.state.inventory.find(i=>i.id==='wood')?.qty||0, coins: tf.state.coins, jobs: (tf.state.market.fr?.jobs||[]).length })`,
  )) as { wood: number; coins: number; jobs: number };
  rec('B delivered', afterDel.coins > coinsB1 && afterDel.wood < afterTake.wood, JSON.stringify({ coinsB1, afterDel }));
  await B.page.screenshot({ path: 'docs/shots/g101/956x440-en-B-delivered.png' });

  // A box at dest has wood
  await when(
    A.page,
    `((tf.state.market.wo?.box?.[tf.state.activeId]?.['${dest.id}']?.wood)||0) >= 30 || ((tf.state.market.wo?.box?.[tf.net.playerId]?.['${dest.id}']?.wood)||0) >= 30`,
    45_000,
  );
  const box = (await ev(
    A.page,
    `tf.state.market.wo?.box?.[tf.state.activeId]?.['${dest.id}']?.wood || tf.state.market.wo?.box?.[tf.net.playerId]?.['${dest.id}']?.wood || 0`,
  )) as number;
  rec('A box at dest has wood', box >= 30, String(box));

  writeFileSync(
    'docs/qa/g101-freight-two-client.json',
    JSON.stringify({ rows, code, from, dest, afterPost, afterTake, afterDel, box, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A.browser.close();
  await B.browser.close();
});
