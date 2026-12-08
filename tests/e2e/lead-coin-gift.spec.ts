/* LEAD S-e8a914e: two phones in a family room — A gives B 5 of her own coins from the family sheet (🎁 5), B gives 1 back.
   Real CDP taps @956x440, real room server (`npm run build:server` first). Emulation only, not a real iPhone. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, settled } from './helpers/touch';
import { closeTogether } from './helpers/exchange';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3897;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-lead-gift-')) },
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

test('LEAD coin gift: A gives B 5 coins, B gives 1 back, nobody else is touched @956x440', async () => {
  test.setTimeout(600_000);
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

  await api(`coins?room=${code}&id=${A.id}&n=40`);
  await when(A.page, `tf.state.coins >= 40`, 30_000);
  const a0 = (await ev(A.page, `tf.state.coins`)) as number;
  const b0 = (await ev(B.page, `tf.state.coins`)) as number;
  const fam0 = (await ev(A.page, `tf.state.market.family.coins||0`)) as number;

  await tapSel(A, '#tf-family-chip');
  await when(A.page, `!document.getElementById('tf-family')?.hidden`, 15_000);
  const row = `[data-gift-to="${B.id}"]`;
  await A.page.waitForSelector(row, { timeout: 20_000 });
  expect(await A.page.locator('#tf-family').innerText()).toMatch(/wallet|кошел/i);
  await tapSel(A, `${row} [data-fm="gift"][data-n="5"]`);
  await when(B.page, `tf.state.coins === ${b0 + 5}`, 20_000);
  await when(A.page, `tf.state.coins === ${a0 - 5}`, 20_000);
  await A.page.screenshot({ path: 'docs/shots/lead-coin-gift-A-956x440.png' });

  await tapSel(B, '#tf-family-chip');
  await when(B.page, `!document.getElementById('tf-family')?.hidden`, 15_000);
  await tapSel(B, `[data-gift-to="${A.id}"] [data-fm="gift"][data-n="1"]`);
  await when(A.page, `tf.state.coins === ${a0 - 4}`, 20_000);
  await when(B.page, `tf.state.coins === ${b0 + 4}`, 20_000);
  await B.page.screenshot({ path: 'docs/shots/lead-coin-gift-B-956x440.png' });
  expect((await ev(A.page, `tf.state.market.family.coins||0`)) as number, 'the family store is not touched').toBe(fam0);

  await A0.browser.close();
  await B0.browser.close();
});
