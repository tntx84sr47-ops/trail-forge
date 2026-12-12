/* ITEMS B4: a graded, worn item handed from one phone to another through the server room (Family), with real CDP taps at 956x440.
   The exchange window shows the instance (grade frame + name + condition) on both phones; after both confirm, the SAME uid with the
   same grade and durability is in B's bag and gone from A's. Needs `npm run build:server` first (TF_TEST=1 hooks) — server/dist is
   git-ignored, so an old bundle silently tests old server code (I-H5 found one from 12-06). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freshServer } from './helpers/items-fresh-server'; // I-H8: never test a stale server bundle
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3877;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', [freshServer()], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-b4-')) },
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
interface Phone { page: Page; cdp: any; id: string }

async function unblock(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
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

test('ITEMS-B4: graded axe (uid, grade, durability) moves between two phones by exchange @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const x of [A0, B0]) x.page.on('pageerror', (e) => errors.push(String(e)));
  for (const x of [A0, B0]) await x.page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 120_000 }); // I-H5: a busy machine boots slower
  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A0.page, 'tf.net.room.code')) as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  const A: Phone = { page: A0.page, cdp: A0.cdp, id: (await ev(A0.page, 'tf.net.playerId')) as string };
  const B: Phone = { page: B0.page, cdp: B0.cdp, id: (await ev(B0.page, 'tf.net.playerId')) as string };
  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ x: v.center.x, z: v.center.z }))`)) as Array<{ x: number; z: number }>;
  const v0 = vs[0]!;
  for (const [p, dx] of [[A, 1], [B, 3]] as const) {
    await api(`place?room=${code}&id=${p.id}&x=${v0.x + dx}&z=${v0.z}`);
    await when(p.page, `Math.hypot(tf.state.player.position.x - ${v0.x + dx}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  }
  // A gets a pick: the server turns a plain durable row into a unique instance (uid, grade, durability).
  await api(`give?room=${code}&id=${A.id}&item=pick&qty=1`);
  await when(A.page, `tf.state.inventory.some(s => s.id === 'pick' && s.uid)`, 60_000);
  const before = (await ev(A.page, `tf.state.inventory.filter(s => s.id === 'pick' && s.uid).pop()`)) as { uid: string; g: number; dur: number };

  // I-H5: the invite tap can land while the menu still slides in; a player taps again until the trade exists in the room
  const tradeOpen = `Object.values(tf.state.market.trades ?? {}).some(t => t.offer && t.offer['${B.id}'])`;
  let invited = false;
  for (let i = 0; i < 5 && !invited; i++) {
    if (!(await A.page.locator(`[data-xo="${B.id}"]`).count())) {
      await ev(A.page, `tf.command({ type: 'openPanel', panel: null })`);
      await tapSel(A, '[data-act="menu"]');
      await tapSel(A, '[data-m="exchange"]');
    }
    await tapSel(A, `[data-xo="${B.id}"]`);
    invited = await when(A.page, tradeOpen, 15_000).then(() => true, () => false);
  }
  if (!invited) throw new Error('A tapped B five times and no trade opened in the room');
  await when(B.page, `!!document.querySelector('.mk-xwrap')`, 90_000);
  // A real player taps again if the window redrew under the finger; the state is the judge.
  let offered = false;
  for (let i = 0; i < 8 && !offered; i++) {
    await tapSel(A, `[data-xu="${before.uid}"][data-d="1"]`);
    offered = await when(A.page, `(Object.values(tf.state.market.trades)[0]?.offer['${A.id}']?.uids ?? []).includes('${before.uid}')`, 12_000).then(() => true, () => false);
  }
  if (!offered) throw new Error(`A's offer of ${before.uid} never reached the room after 8 taps`);
  // B sees exactly that instance (grade frame chip + condition) before confirming.
  await when(B.page, `!!document.querySelector('.mk-offer [data-uniq]')`, 30_000).catch(async (e) => {
    console.log('DIAG A', JSON.stringify(await ev(A.page, `({ trades: tf.state.market.trades, inv: tf.state.inventory.filter(s => s.uid), active: tf.state.activeId })`)));
    console.log('DIAG B', JSON.stringify(await ev(B.page, `({ trades: tf.state.market.trades, html: document.querySelector('.mk-xwrap')?.innerHTML.slice(0, 300) })`)));
    throw e;
  });
  await expect(B.page.locator('.mk-offer [data-uniq] .it-grade')).toBeVisible();
  await B.page.screenshot({ path: 'docs/shots/items-b4-transfer-B-956x440.png' });
  await A.page.screenshot({ path: 'docs/shots/items-b4-transfer-A-956x440.png' });
  await tapSel(A, '[data-xok]');
  await when(B.page, `Object.values(tf.state.market.trades)[0].ok['${A.id}'] === true`, 30_000);
  await tapSel(B, '[data-xok]');
  await when(B.page, `tf.state.inventory.some(s => s.uid === '${before.uid}')`, 30_000);
  await when(A.page, `!tf.state.inventory.some(s => s.uid === '${before.uid}')`, 30_000);
  const got = (await ev(B.page, `tf.state.inventory.find(s => s.uid === '${before.uid}')`)) as { uid: string; g: number; dur: number };
  expect([got.uid, got.g, got.dur]).toEqual([before.uid, before.g, before.dur]);
  // a replayed confirm changes nothing (no dupes)
  await ev(A.page, `tf.command({ type: 'exchangeConfirm', id: 'gone', rev: 0 })`);
  await B.page.waitForTimeout(800);
  expect(((await ev(B.page, `tf.state.inventory.filter(s => s.uid === '${before.uid}').length`)) as number)).toBe(1);
  expect(errors).toEqual([]);
  await A0.browser.close();
  await B0.browser.close();
});
