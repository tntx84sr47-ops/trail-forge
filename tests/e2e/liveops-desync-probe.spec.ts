/* ==== LIVEOPS ==== S-2388d1c (COMBAT request B1 K2): the desync probe on the real room server with two phones
   (956x440, the game's own net client). The hub runs with TF_PROBE=1 (every 4th frame a probe), the pages with
   ?desync=1. Both phones walk for ~20 s. Asserts: probes arrive, the wire-only shadow matches the server bit for bit
   (no network desync); prints which top-level keys the client itself changes in the live replica (drift), for COMBAT /
   Grok to judge. Needs `npm run build:server`. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3896;
const QUERY = `?gpu=1&desync=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_PROBE: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-desync-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const inWorld = (page: Page) => page.waitForFunction(() => !!(window as any).__tf?.net?.room?.code && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
const stats = (page: Page) => ev(page, 'JSON.parse(JSON.stringify(tf.net.desync.stats))') as Promise<{ probes: number; wireOk: number; wireBad: number; skipped: number; drift: Record<string, number>; firstBad: unknown }>;

test('S-2388d1c: two phones, the wire matches the server bit for bit @956x440', async () => {
  test.setTimeout(400_000);
  const A = await launch({ width: 956, height: 440 }, QUERY);
  await A.page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult'));
  await A.page.waitForTimeout(1600);
  await ev(A.page, `tf.net.createRoom('family', {})`).catch(() => undefined);
  await inWorld(A.page);
  const code = (await ev(A.page, 'tf.net.room.code')) as string;
  const C = await launch({ width: 956, height: 440 }, QUERY);
  await C.page.waitForTimeout(1600);
  await ev(C.page, `tf.net.joinRoom(${JSON.stringify(code)})`).catch(() => undefined);
  await inWorld(C.page);
  for (const p of [A.page, C.page]) await p.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });

  // both walk: the game's own input (predicted locally, sent as commands)
  for (let i = 0; i < 10; i++) {
    await A.page.evaluate((i) => (window as any).__tf.command({ type: 'move', x: i % 2 ? 1 : -1, z: 0.6 }), i).catch(() => undefined);
    await C.page.evaluate((i) => (window as any).__tf.command({ type: 'move', x: 0.5, z: i % 2 ? 1 : -1 }), i).catch(() => undefined);
    await A.page.waitForTimeout(2000);
  }
  const a = await stats(A.page);
  const c = await stats(C.page);
  console.log('[desync] adult', JSON.stringify(a));
  console.log('[desync] child', JSON.stringify(c));
  for (const s of [a, c]) {
    expect(s.probes).toBeGreaterThan(3);
    expect(s.wireOk).toBeGreaterThan(0);
    expect(s.wireBad).toBe(0); // no network desync
  }
  await A.browser.close();
  await C.browser.close();
});
