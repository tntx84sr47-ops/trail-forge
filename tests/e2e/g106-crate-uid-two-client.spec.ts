/* G106 two-client crate uid: A Puts graded axe into public crate, B Takes it.
   Real CDP taps @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3897;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const UID = 'u-axe-g106';
const CRATE = 'g106crate';
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g106-')) },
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
  await p.page.waitForTimeout(250);
}
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G106: A Puts uid axe in crate, B Takes it', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g106', { recursive: true });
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
  const cx = v0.x + 1;
  const cz = v0.z;
  await api(`place?room=${code}&id=${A.id}&x=${cx}&z=${cz}`);
  await api(`place?room=${code}&id=${B.id}&x=${cx + 1.5}&z=${cz}`);
  await when(A.page, `Math.hypot(tf.state.player.position.x - ${cx}, tf.state.player.position.z - ${cz}) < 2.5`, 30_000);

  // Public crate owned by A near both
  const crate = await api(`crate?room=${code}&id=${A.id}&x=${cx + 0.8}&z=${cz}&access=public`);
  rec('crate spawned', crate?.ok !== false, JSON.stringify(crate));
  // Prefer named uid if API returns it; else find any crate
  await when(A.page, `tf.state.builds.some(b => b.id==='crate' || b.uid)`, 45_000);
  const crateUid = (await ev(
    A.page,
    `tf.state.builds.find(b => (b.id==='crate' || b.store) && Math.hypot(b.x-(${cx}+0.8), b.z-(${cz})) < 3)?.uid || tf.state.builds.find(b=>b.store)?.uid`,
  )) as string | null;
  rec('crate uid known', !!crateUid, String(crateUid));

  const give = await api(`give?room=${code}&id=${A.id}&item=axe&uid=${UID}&g=1&dur=70&by=bob`);
  rec('give?uid ok', give?.ok === true, JSON.stringify(give));
  await when(A.page, `tf.state.inventory.some(r => r.uid==='${UID}')`, 45_000);

  // Open by event (chip can stay hidden if panel/story gates flicker online)
  await A.page.evaluate((uid) => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    if (tf.state.story) tf.state.story.card = null;
    window.dispatchEvent(new CustomEvent('tf:crate', { detail: uid }));
  }, crateUid);
  await when(A.page, `!document.getElementById('w1-crate')?.hidden`, 20_000);
  await A.page.waitForSelector(`[data-w1-putu="${UID}"]`, { timeout: 20_000 });
  await tapSel(A, `[data-w1-putu="${UID}"]`);
  await when(
    A.page,
    `tf.state.builds.some(b => (b.store?.slots||[]).some(s => s.uid==='${UID}')) || (tf.state.builds.find(b=>b.uid==='${crateUid}')?.store?.slots||[]).some(s=>s.uid==='${UID}')`,
    45_000,
  );
  const afterPut = (await ev(
    A.page,
    `({ gone: !tf.state.inventory.some(r=>r.uid==='${UID}'), slot: (tf.state.builds.find(b=>b.uid==='${crateUid}')?.store?.slots||[]).find(s=>s.uid==='${UID}') })`,
  )) as { gone: boolean; slot?: { uid?: string; g?: number; dur?: number; by?: string } };
  rec('A Put uid into crate', afterPut.gone && afterPut.slot?.g === 1 && afterPut.slot?.dur === 70, JSON.stringify(afterPut));
  await A.page.screenshot({ path: 'docs/shots/g106/956x440-en-A-putu.png' });

  // close A's sheet so B can open
  await A.page.evaluate(() => (document.querySelector('#w1-crate [data-w1-close]') as HTMLElement | null)?.click());
  await A.page.waitForTimeout(300);

  await when(B.page, `tf.state.builds.some(b => (b.store?.slots||[]).some(s => s.uid==='${UID}'))`, 45_000);
  await B.page.evaluate((uid) => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    if (tf.state.story) tf.state.story.card = null;
    window.dispatchEvent(new CustomEvent('tf:crate', { detail: uid }));
  }, crateUid);
  await when(B.page, `!document.getElementById('w1-crate')?.hidden`, 20_000);
  await B.page.waitForSelector(`[data-w1-takeu="${UID}"]`, { timeout: 20_000 });
  await tapSel(B, `[data-w1-takeu="${UID}"]`);
  await when(B.page, `tf.state.inventory.some(r => r.uid==='${UID}')`, 45_000);
  const afterTake = (await ev(
    B.page,
    `({ axe: tf.state.inventory.find(r=>r.uid==='${UID}'), left: (tf.state.builds.find(b=>b.uid==='${crateUid}')?.store?.slots||[]).filter(s=>s.uid==='${UID}').length })`,
  )) as { axe?: { g?: number; dur?: number; by?: string; id?: string }; left: number };
  rec(
    'B Take uid from crate',
    !!afterTake.axe && afterTake.axe.g === 1 && afterTake.axe.dur === 70 && afterTake.axe.by === 'bob' && afterTake.left === 0,
    JSON.stringify(afterTake),
  );
  await B.page.screenshot({ path: 'docs/shots/g106/956x440-en-B-takeu.png' });

  writeFileSync(
    'docs/qa/g106-crate-uid-two-client.json',
    JSON.stringify({ rows, code, crateUid, give, afterPut, afterTake, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A.browser.close();
  await B.browser.close();
});
