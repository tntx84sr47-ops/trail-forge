/* T-23 W1 client on the server: a family crate, a kid and a parent on two phones, access toggle, kit picker, change log.
   Every button is a real CDP touch at 956x440. Needs `npm run build:server`; the server runs with TF_TEST=1. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3877;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-t23-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const when = (page: Page, expr: string, timeout = 60_000) =>
  page.waitForFunction(`(() => { const tf = window.__tf; try { return !!(${expr}); } catch { return false; } })()`, null, { timeout });
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

async function tapSel(page: Page, cdp: any, sel: string) {
  await page.waitForSelector(sel, { timeout: 30_000, state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp, await centerOf(page, sel), 70);
  await page.waitForTimeout(350);
}
const unblock = (page: Page) =>
  page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });

test('T-23: family crate (kid puts, cannot take; parent takes), access toggle, kit picker, change log @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const x of [A0, B0]) x.page.on('pageerror', (e) => errors.push(String(e)));
  await ev(A0.page, `tf.state.parental.profile = 'adult'`);
  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A0.page, 'tf.net.room.code')) as string;
  await ev(B0.page, `tf.state.parental.profile = 'child'`);
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  for (const p of [A0, B0]) {
    if (await ev(p.page, 'tf.state.panel === "together"')) {
      await tapSel(p.page, p.cdp, '.pn-x');
      await when(p.page, 'tf.state.panel === null', 15_000);
    }
  }
  const aId = (await ev(A0.page, 'tf.net.playerId')) as string;
  const bId = (await ev(B0.page, 'tf.net.playerId')) as string;
  expect(await ev(B0.page, 'tf.state.parental.profile')).toBe('child');

  const pos = (await ev(A0.page, '({x: tf.state.player.position.x, z: tf.state.player.position.z})')) as { x: number; z: number };
  const cx = pos.x + 40;
  const cz = pos.z;
  await api(`crate?room=${code}&id=${aId}&x=${cx}&z=${cz}&access=family`);
  await api(`give?room=${code}&id=${bId}&item=wood&qty=7`);
  await api(`give?room=${code}&id=${aId}&item=stone&qty=3`);
  await api(`place?room=${code}&id=${aId}&x=${cx - 1.5}&z=${cz}`);
  await api(`place?room=${code}&id=${bId}&x=${cx + 1.5}&z=${cz}`);
  await when(A0.page, `tf.state.builds.some((b) => b.uid.startsWith('tt_'))`, 30_000);
  await when(B0.page, `Math.hypot(tf.state.player.position.x - ${cx + 1.5}, tf.state.player.position.z - ${cz}) < 2.5 && tf.state.builds.some((b) => b.uid.startsWith('tt_'))`, 30_000);

  const crateOf = async () => ((await api(`builds?room=${code}`)).builds as any[]).find((b) => b.uid.startsWith('tt_'));
  // kid: chip -> sheet -> put 1 wood; the take tiles are closed, with a reason
  const kidWood = (await ev(B0.page, `(tf.state.inventory.find((s) => s.id === 'wood') || {qty: 0}).qty`)) as number;
  expect(kidWood).toBeGreaterThanOrEqual(7);
  await tapSel(B0.page, B0.cdp, '#w1-crate-chip');
  await when(B0.page, `!document.getElementById('w1-crate').hidden`, 10_000);
  await tapSel(B0.page, B0.cdp, '[data-w1-put="wood"]');
  await expect.poll(async () => JSON.stringify((await crateOf()).store), { timeout: 20_000 }).toContain('wood');
  await tapSel(B0.page, B0.cdp, '[data-w1-qty="all"]');
  await tapSel(B0.page, B0.cdp, '[data-w1-put="wood"]');
  await expect.poll(async () => ((await crateOf()).store?.slots ?? []).find((x: any) => x.id === 'wood')?.qty, { timeout: 20_000 }).toBe(kidWood);
  const note = await B0.page.textContent('#w1-crate .w1-col.crate .w1-note');
  expect(note).toMatch(/Kids can only|Дети могут только/);
  await tapSel(B0.page, B0.cdp, '[data-w1-take="wood"]');
  await B0.page.waitForTimeout(600);
  expect(((await crateOf()).store.slots as any[]).find((x) => x.id === 'wood').qty).toBe(kidWood);
  await B0.page.screenshot({ path: 'docs/shots/t23-crate-kid-956x440.png' });
  await tapSel(B0.page, B0.cdp, '[data-w1-close]');

  // parent: takes everything back
  await tapSel(A0.page, A0.cdp, '#w1-crate-chip');
  await when(A0.page, `!document.getElementById('w1-crate').hidden`, 10_000);
  await tapSel(A0.page, A0.cdp, '[data-w1-qty="all"]');
  await A0.page.screenshot({ path: 'docs/shots/t23-crate-parent-956x440.png' });
  const woodBefore = (await ev(A0.page, `(tf.state.inventory.find((s) => s.id === 'wood') || {qty: 0}).qty`)) as number;
  await tapSel(A0.page, A0.cdp, '[data-w1-take="wood"]');
  await expect.poll(async () => (await ev(A0.page, `(tf.state.inventory.find((s) => s.id === 'wood') || {qty: 0}).qty`)) as number, { timeout: 20_000 }).toBe(woodBefore + kidWood);
  await tapSel(A0.page, A0.cdp, '[data-w1-close]');

  // access toggle + kit picker in the build panel; the log shows who did what
  await ev(A0.page, `tf.command({ type: 'openPanel', panel: 'build' })`);
  await when(A0.page, `tf.state.panel === 'build'`, 10_000);
  await tapSel(A0.page, A0.cdp, '.w1-seg [data-w1-acc="personal"]');
  await expect.poll(async () => (await crateOf()).access, { timeout: 15_000 }).toBe('personal');
  await tapSel(A0.page, A0.cdp, '.w1-seg [data-w1-acc="family"]');
  await expect.poll(async () => (await crateOf()).access, { timeout: 15_000 }).toBe('family');
  await tapSel(A0.page, A0.cdp, '.w1-kit');
  await A0.page.waitForSelector('.w1-kitinfo .w1-price', { timeout: 10_000 });
  await A0.page.waitForSelector('#w1-kits .w1-log li', { timeout: 10_000 });
  expect(await A0.page.textContent('#w1-kits .w1-log')).toMatch(/\S/);
  await A0.page.screenshot({ path: 'docs/shots/t23-build-kits-956x440.png' });
  expect(errors, errors.join('\n')).toEqual([]);
});
