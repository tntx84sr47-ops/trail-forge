/* G28: Family room two-client — steal chip stays hidden even with a nearby pack.
   Inverse of G24. Real CDP @956x440. Needs build:server. Emulation only. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3889;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-g28-')) },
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
async function forceAdult(page: Page) {
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
  });
}

test('G28: Family room hides steal chip while A hauls a pack', async () => {
  test.setTimeout(600_000);
  mkdirSync('docs/shots/g28', { recursive: true });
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
  rec('two adults joined Family room', !!code && A.id !== B.id, JSON.stringify({ code, A: A.id, B: B.id }));

  const fam = await Promise.all([
    A.page.evaluate(() => !!(window as any).__tf.state.familyMode),
    B.page.evaluate(() => !!(window as any).__tf.state.familyMode),
  ]);
  rec('both see Family mode', fam[0] && fam[1], JSON.stringify(fam));

  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z }))`)) as Array<{
    id: string;
    x: number;
    z: number;
  }>;
  const v0 = vs[0]!;
  await api(`place?room=${code}&id=${A.id}&x=${v0.x + 1}&z=${v0.z}`);
  await api(`place?room=${code}&id=${B.id}&x=${v0.x + 1.5}&z=${v0.z}`);
  await when(A.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 1}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  await when(B.page, `Math.hypot(tf.state.player.position.x - ${v0.x + 1.5}, tf.state.player.position.z - ${v0.z}) < 2.5`, 30_000);
  await api(`coins?room=${code}&id=${A.id}&n=400`);
  await api(`stock?room=${code}&village=${v0.id}&key=wood&n=80`);
  // packBuy needs a destination village that can pay the payout (G141): fill every other village's coin stock
  for (const v of vs.slice(1)) await api(`stock?room=${code}&village=${v.id}&key=coins&n=600`);
  await when(A.page, `tf.state.coins >= 300`, 30_000);

  await A.page.evaluate((vid) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.labor.points = Math.max(st.labor.points, 50);
    const tx = `${st.activeId}.${Date.now().toString(36)}.1.${Math.floor(Math.random() * 1e6).toString(36)}`;
    tf.command({ type: 'packBuy', villageId: vid, key: 'wood', txId: tx });
  }, v0.id);
  await when(A.page, `!!tf.state.market.packs['${A.id}']`, 30_000);
  await when(B.page, `!!tf.state.market.packs['${A.id}']`, 30_000);
  const pack = (await ev(B.page, `tf.state.market.packs['${A.id}']`)) as { key: string };
  rec('B sees A wood pack', pack?.key === 'wood', JSON.stringify(pack));

  await B.page.waitForTimeout(800);
  const steal = await B.page.evaluate(() => {
    const c = document.getElementById('tf-steal-chip');
    return { exists: !!c, hidden: !c || c.hidden };
  });
  rec('B steal chip hidden in Family', steal.hidden, JSON.stringify(steal));
  await B.page.screenshot({ path: 'docs/shots/g28/956x440-en-B-no-steal.png' });

  // packSteal command path must also refuse
  const denied = await B.page.evaluate((from) => {
    const tf = (window as any).__tf;
    const before = !!tf.state.market.packs[from];
    const ok = tf.command({
      type: 'packSteal',
      from,
      txId: `${tf.state.activeId}.${Date.now().toString(36)}.1.xx`,
    });
    return { ok, before, aStill: !!tf.state.market.packs[from], bHas: !!tf.state.market.packs[tf.state.activeId] };
  }, A.id);
  rec('packSteal refused in Family', !denied.ok && denied.aStill && !denied.bHas, JSON.stringify(denied));

  writeFileSync(
    'docs/qa/g28-family-steal-hidden-two-client.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await A0.browser.close();
  await B0.browser.close();
});
