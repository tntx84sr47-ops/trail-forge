/* E1 trade and economy on the server: two phones (two browser contexts) in one Family room use the village market,
   haul a trade pack, and exchange goods directly. All buttons are real CDP touches at 956x440.
   Needs `npm run build:server` first; the server runs with TF_TEST=1 (place/give/coins hooks). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3875;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-e1-')) },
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

interface Phone {
  page: Page;
  cdp: any;
  id: string;
}

async function unblock(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}

/** A real touch on a control, after bringing it into view of its scrolling parent. */
async function tapSel(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { timeout: 30_000 });
  await p.page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(120);
  await tap(p.cdp, await centerOf(p.page, sel), 70);
  await p.page.waitForTimeout(150);
}

async function openFromMenu(p: Phone, what: 'market' | 'exchange') {
  // LEAD (2026-12-07): a wide window hides the top buttons under it (hud-clear.ts), so close it with its own ✕ first, like a player does
  if (await ev(p.page, 'tf.state.panel !== null')) await closePanel(p);
  await tapSel(p, '[data-act="menu"]');
  await tapSel(p, `[data-m="${what}"]`);
  await p.page.waitForSelector('.mk-sheet', { timeout: 20_000 });
}

async function closePanel(p: Phone) {
  await tapSel(p, '.pn-x');
  await when(p.page, 'tf.state.panel === null', 15_000);
}

const qty = (p: Phone, item: string) => ev(p.page, `(tf.state.inventory.find(s => s.id === '${item}')?.qty ?? 0)`) as Promise<number>;
const coins = (p: Phone) => ev(p.page, 'tf.state.coins') as Promise<number>;

test('E1: market buy/sell, trade pack, and a two-phone exchange on the server @956x440', async () => {
  test.setTimeout(900_000);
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
  const A: Phone = { page: A0.page, cdp: A0.cdp, id: (await ev(A0.page, 'tf.net.playerId')) as string };
  const B: Phone = { page: B0.page, cdp: B0.cdp, id: (await ev(B0.page, 'tf.net.playerId')) as string };
  expect(A.id).not.toBe(B.id);

  const vs = (await ev(A.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z}))`)) as Array<{ id: string; x: number; z: number }>;
  expect(vs.length).toBeGreaterThanOrEqual(2);
  const v0 = vs[0]!;
  
  const place = async (p: Phone, v: { x: number; z: number }, dx: number) => {
    await api(`place?room=${code}&id=${p.id}&x=${v.x + dx}&z=${v.z}`);
    await when(p.page, `Math.hypot(tf.state.player.position.x - ${v.x + dx}, tf.state.player.position.z - ${v.z}) < 2.5`, 30_000);
  };
  await place(A, v0, 1);
  await place(B, v0, 3);
  await api(`coins?room=${code}&id=${A.id}&n=300`);
  await api(`coins?room=${code}&id=${B.id}&n=40`);
  await api(`give?room=${code}&id=${A.id}&item=wood&qty=12`);
  await api(`give?room=${code}&id=${B.id}&item=stone&qty=8`);
  // E0: village must fund buys from the player — default treasury is often 0 after ITEMS rules.
  await api(`stock?room=${code}&village=${v0.id}&key=coins&n=500`);
  await when(A.page, `tf.state.coins === 300 && tf.state.inventory.some(s => s.id === 'wood' && s.qty >= 12)`);
  await when(B.page, `tf.state.coins === 40 && tf.state.inventory.some(s => s.id === 'stone' && s.qty >= 8)`);
  await when(A.page, `(tf.state.villages.find(v => v.id === '${v0.id}')?.stock?.coins ?? 0) >= 400`, 30_000);

  // ---- village market: sell wood with a real tap; the server moves coins and the village stock
  const stockOf = (p: Phone, id: string, key: string) => ev(p.page, `tf.state.villages.find(v => v.id === '${id}').stock.${key}`) as Promise<number>;
  await openFromMenu(A, 'market');
  await expect(A.page.locator('.mk-row[data-k="wood"]')).toBeVisible();
  await A.page.screenshot({ path: 'docs/e1/market-goods-956x440.png' });
  const wood0 = await qty(A, 'wood');
  const coin0 = await coins(A);
  const stock0 = await stockOf(A, v0.id, 'wood');
  await tapSel(A, '[data-mq="5"]');
  await tapSel(A, '[data-ms="wood"]');
  await when(A.page, `tf.state.coins > ${coin0}`, 30_000);
  expect(await qty(A, 'wood')).toBe(wood0 - 5);
  // S-0b39e72: village stock moves in lumps on its own (builds, production: 10 -> 19.5 -> 10.6 within seconds in one run),
  // so "stock rose by the sale" was racy. The sale is proven by coins/inventory above; here both phones must agree on the server stock.
  await expect
    .poll(async () => Math.abs((await stockOf(A, v0.id, 'wood')) - (await stockOf(B, v0.id, 'wood'))), { timeout: 30_000 })
    .toBeLessThan(0.5);

  // a request repeated with the same id (reconnect replay, double delivery) changes nothing
  const coin1 = await coins(A);
  await ev(A.page, `tf.command({ type: 'villageTrade', villageId: '${v0.id}', side: 'sell', key: 'wood', amount: 1, txId: 'e2e-dup-1' })`);
  await when(A.page, `tf.state.coins > ${coin1}`, 30_000);
  const coin2 = await coins(A);
  await ev(A.page, `tf.command({ type: 'villageTrade', villageId: '${v0.id}', side: 'sell', key: 'wood', amount: 1, txId: 'e2e-dup-1' })`);
  await A.page.waitForTimeout(1500);
  expect(await coins(A)).toBe(coin2);
  expect(await qty(A, 'wood')).toBe(wood0 - 6);

  // ---- trade pack: buy at v0 with a tap, other phone cannot take it in Family
  // G141: Buy stays disabled ("no coins") while no destination village can pay the payout; fund them like v0 above.
  for (const v of vs) if (v.id !== v0.id) await api(`stock?room=${code}&village=${v.id}&key=coins&n=500`);
  await when(A.page, `tf.state.villages.filter(v => v.id !== '${v0.id}').every(v => (v.stock?.coins ?? 0) >= 400)`, 30_000);
  await tapSel(A, '[data-mt="packs"]');
  await expect(A.page.locator('.mk-best')).toBeVisible();
  await A.page.screenshot({ path: 'docs/e1/market-packs-956x440.png' });
  const beforePack = await coins(A);
  const destId = await A.page.evaluate(() => (document.querySelector('[data-pb]') as HTMLElement).dataset.to!);
  await tapSel(A, '[data-pb]');
  await when(A.page, `tf.state.market.packs['${A.id}']`, 30_000);
  const v1 = vs.find((v) => v.id === destId)!;
  expect(v1.id).not.toBe(v0.id);
  expect(await coins(A)).toBeLessThan(beforePack);
  await ev(B.page, `tf.command({ type: 'packSteal', from: '${A.id}', txId: 'e2e-steal' })`);
  await B.page.waitForTimeout(1500);
  expect(await ev(A.page, `!!tf.state.market.packs['${A.id}']`)).toBe(true);
  expect(await ev(B.page, `!!tf.state.market.packs['${B.id}']`)).toBe(false);
  await closePanel(A);

  // ---- direct exchange: A gives wood, B gives stone and coins; both confirm; one atomic swap
  await openFromMenu(A, 'exchange');
  await tapSel(A, `[data-xo="${B.id}"]`);
  await when(A.page, `tf.state.market.trades && Object.keys(tf.state.market.trades).length === 1`, 30_000);
  await when(B.page, `!!document.querySelector('.mk-xwrap')`, 90_000).catch(async (e) => {
    console.log('B DIAG', JSON.stringify(await ev(B.page, `({ panel: tf.state.panel, id: tf.state.activeId, trades: tf.state.market.trades })`)));
    throw e;
  }); // B's window opens by itself
  const wA = await qty(A, 'wood');
  const sA = await qty(A, 'stone');
  const wB = await qty(B, 'wood');
  const sB = await qty(B, 'stone');
  const cA = await coins(A);
  const cB = await coins(B);
  for (let i = 0; i < 3; i++) await tapSel(A, '[data-xi="wood"][data-d="1"]');
  for (let i = 0; i < 2; i++) await tapSel(B, '[data-xi="stone"][data-d="1"]');
  await tapSel(B, '[data-xc="5"]');
  await when(A.page, `Object.values(tf.state.market.trades)[0].offer['${B.id}'].coins === 5`, 30_000);
  await A.page.screenshot({ path: 'docs/e1/exchange-A-956x440.png' });
  await B.page.screenshot({ path: 'docs/e1/exchange-B-956x440.png' });

  // A confirms; B then changes the offer: A's confirmation is void and the old confirm cannot trade the new offer
  await tapSel(A, '[data-xok]');
  await when(B.page, `Object.values(tf.state.market.trades)[0].ok['${A.id}'] === true`, 30_000);
  await tapSel(B, '[data-xi="stone"][data-d="1"]');
  await when(A.page, `Object.values(tf.state.market.trades)[0].ok['${A.id}'] === false`, 30_000);
  expect(await qty(A, 'wood')).toBe(wA);
  await tapSel(B, '[data-xok]');
  await tapSel(A, '[data-xok]');
  await when(A.page, `Object.keys(tf.state.market.trades).length === 0`, 30_000);
  await when(B.page, `Object.keys(tf.state.market.trades).length === 0`, 30_000);
  await when(B.page, `tf.state.coins === ${cB - 5}`, 30_000);
  expect(await qty(A, 'wood')).toBe(wA - 3);
  expect(await qty(A, 'stone')).toBe(sA + 3);
  expect(await qty(B, 'wood')).toBe(wB + 3);
  expect(await qty(B, 'stone')).toBe(sB - 3);
  expect(await coins(A)).toBe(cA + 5);
  expect(await coins(B)).toBe(cB - 5);
  await closePanel(A);
  await closePanel(B);

  // ---- deliver the pack at a far village (production can refill stock to cap: clear room + fund pay)
  await place(A, v1, 1);
  await api(`stock?room=${code}&village=${v1.id}&key=wood&n=0`);
  await api(`stock?room=${code}&village=${v1.id}&key=coins&n=400`);
  await when(A.page, `(tf.state.villages.find(v => v.id === '${v1.id}')?.stock?.wood ?? 99) < 15`, 30_000);
  await when(A.page, `(tf.state.villages.find(v => v.id === '${v1.id}')?.stock?.coins ?? 0) >= 200`, 30_000);
  await openFromMenu(A, 'market');
  await tapSel(A, '[data-mt="packs"]');
  // Production may refill while the panel opens — clear again right before Deliver.
  await api(`stock?room=${code}&village=${v1.id}&key=wood&n=0`);
  await when(A.page, `(tf.state.villages.find(v => v.id === '${v1.id}')?.stock?.wood ?? 99) < 15`, 15_000);
  await A.page.waitForTimeout(400);
  const beforeDeliver = await coins(A);
  await tapSel(A, '[data-pd]');
  await when(A.page, `!tf.state.market.packs['${A.id}']`, 30_000).catch(async (e) => {
    console.log(
      'DELIVER DIAG',
      JSON.stringify(await ev(A.page, `({ pos: tf.state.player.position, pack: tf.state.market.packs['${A.id}'], toasts: [...document.querySelectorAll('.toast-item')].map(x => x.textContent), v: tf.state.villages.map(v => ({ id: v.id, c: v.center, r: v.radius, wood: v.stock.wood, cap: v.stockCap })) })`)),
    );
    throw e;
  });
  expect(await coins(A)).toBeGreaterThan(beforeDeliver);
  await closePanel(A);

  // ---- a phone that drops in the middle of an exchange cancels it, and nothing moves
  await place(A, v0, 1);
  await openFromMenu(A, 'exchange');
  await tapSel(A, `[data-xo="${B.id}"]`);
  await when(A.page, `Object.keys(tf.state.market.trades).length === 1`, 30_000);
  await tapSel(A, '[data-xi="wood"][data-d="1"]');
  const wood3 = await qty(A, 'wood');
  await B.page.goto('about:blank');
  await when(A.page, `Object.keys(tf.state.market.trades).length === 0`, 60_000);
  expect(await qty(A, 'wood')).toBe(wood3);

  expect(errors, errors.join('\n')).toEqual([]);
  await A0.browser.close();
  await B0.browser.close();
});
