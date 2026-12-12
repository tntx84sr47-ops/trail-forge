/* ITEMS I2: worn gear belongs to one member. Two phones in one Family room through the server: the child puts on boots with real
   CDP taps at 956x440; the father's feet slot stays empty and his unequip cannot take them; GET /tf-test/invariants reports no issue.
   Needs `npm run build:server` first (TF_TEST=1 hooks). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freshServer } from './helpers/items-fresh-server'; // I-H8: never test a stale server bundle
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3879;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', [freshServer()], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-i2-')) },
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

test('ITEMS-I2: the child puts on boots; they are the child\'s, not the father\'s; server invariants clean @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const x of [A0, B0]) x.page.on('pageerror', (e) => errors.push(String(e)));
  for (const x of [A0, B0]) await x.page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 120_000 });
  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A0.page, 'tf.net.room.code')) as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf?.net?.room?.members.length === 2, null, { timeout: 30_000 });
  const A: Phone = { page: A0.page, cdp: A0.cdp, id: (await ev(A0.page, 'tf.net.playerId')) as string };
  const B: Phone = { page: B0.page, cdp: B0.cdp, id: (await ev(B0.page, 'tf.net.playerId')) as string };
  await api(`give?room=${code}&id=${B.id}&item=trail_boots&qty=1`);
  await when(B.page, `tf.state.inventory.some(s => s.id === 'trail_boots' && s.uid)`, 60_000);
  const boots = (await ev(B.page, `tf.state.inventory.find(s => s.id === 'trail_boots' && s.uid)`)) as { uid: string };

  // B (child phone): bag → boots → Equip, with real taps
  await tapSel(B, '[data-act="bag"]');
  await B.page.waitForFunction(() => (window as any).__tf.state.panel === 'inventory');
  const idx = (await ev(B.page, `tf.state.inventory.findIndex(s => s.uid === ${JSON.stringify(boots.uid)})`)) as number;
  await tapSel(B, `[data-inv="${idx}"]`);
  await tapSel(B, '[data-wear="1"]');
  await when(B.page, `tf.state.equipment.feet === 'trail_boots' && tf.state.equipQ?.feet?.uid === ${JSON.stringify(boots.uid)}`, 60_000); // slow SwiftShader in a series: 30 s flaked once (E04 run)
  await tapSel(B, '[data-inv-tab="gear"]');
  await expect(B.page.locator('[data-gear="feet"].on')).toBeVisible();

  // A (father phone): his feet slot stays empty, and unequip there cannot take the child's boots
  await tapSel(A, '[data-act="bag"]');
  await A.page.waitForFunction(() => (window as any).__tf.state.panel === 'inventory');
  await A.page.waitForTimeout(800);
  expect(await ev(A.page, 'tf.state.equipment.feet ?? null')).toBeNull();
  await tapSel(A, '[data-inv-tab="gear"]');
  await expect(A.page.locator('[data-gear="feet"]')).toHaveCount(1);
  await expect(A.page.locator('[data-gear="feet"].on')).toHaveCount(0);
  await ev(A.page, `tf.command({ type: 'unequip', slot: 'feet' })`);
  await A.page.waitForTimeout(1200);
  expect(await ev(A.page, `tf.state.inventory.some(s => s.uid === ${JSON.stringify(boots.uid)})`)).toBe(false);
  expect(await ev(B.page, `tf.state.equipQ?.feet?.uid`)).toBe(boots.uid);

  const inv = await api(`invariants?room=${code}`);
  expect(inv.ok).toBe(true);
  expect(inv.issues).toEqual([]);
  await B.page.screenshot({ path: 'docs/shots/items-i2-child-boots-956x440.png' });
  await A.page.screenshot({ path: 'docs/shots/items-i2-father-feet-956x440.png' });
  expect(errors).toEqual([]);
  await A0.browser.close();
  await B0.browser.close();
});
