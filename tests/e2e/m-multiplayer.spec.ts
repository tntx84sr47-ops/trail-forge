import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

const PORT = 3861;
const SERVER = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/tf/standalone.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_DATA: mkdtempSync(join(tmpdir(), 'tf-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1200));
});
test.afterAll(() => {
  srv.kill();
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

test('M1/M2: two players see each other, poses < 300 ms, phrase bubble, offline sleeper, one Jacqueline', async () => {
  test.setTimeout(420_000);
  const A = await launch(undefined, SERVER);
  const B = await launch(undefined, SERVER);

  // B is the daughter (first child login = new game as Jacqueline); A is the adult owner
  await B.page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'newGame', mapId: 'moontrail', character: 'jacqueline' });
    t.state.parental.profile = 'child';
  });
  await A.page.evaluate(() => {
    (window as any).__tf.state.parental.profile = 'adult';
  });

  // A creates a Family world with a real tap
  await A.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'together' }));
  await A.page.waitForSelector('#panel [data-tg="family"]');
  await tap(A.cdp, await centerOf(A.page, '#panel [data-tg="family"]'), 90);
  await A.page.waitForSelector('#tgCodeBig', { timeout: 30_000 });
  const code = (await A.page.textContent('#tgCodeBig'))!.trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

  // B joins by code
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'together' }));
  await B.page.waitForSelector('#tgCode');
  await B.page.fill('#tgCode', code.toLowerCase());
  await tap(B.cdp, await centerOf(B.page, '#panel [data-tg="join"]'), 90);
  await B.page.waitForSelector('#tgCodeBig', { timeout: 30_000 });
  await A.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  await A.page.waitForFunction(() => (window as any).__tf.net.room.members.every((m: any) => m.online), null, { timeout: 30_000 });

  // Members list shows two green triangles on A
  expect(await A.page.locator('#panel .tg-member .presence-tri.online').count()).toBe(2);

  // Jacqueline was claimed by B: A's AI companion is gone for good and she is not duplicated
  try {
    await A.page.waitForFunction(
      () => (window as any).__tf.state.companions.jacqueline.controller === 'player',
      null,
      { timeout: 30_000 },
    );
  } catch (e) {
    console.log('A room', await tf(A.page, 'JSON.stringify(tf.net.room)'), 'err', await tf(A.page, 'tf.net.lastError'));
    console.log('B room', await tf(B.page, 'JSON.stringify(tf.net.room)'), 'err', await tf(B.page, 'tf.net.lastError'), await tf(B.page, 'tf.state.player.id + tf.state.parental.profile'));
    throw e;
  }
  expect(await tf(A.page, 'tf.state.companions.jacqueline.claimedBy')).toBe('server');

  // Close panels and place both players side by side
  for (const P of [A, B]) await P.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  const aPos = await tf(A.page, '({x: tf.state.player.position.x, z: tf.state.player.position.z})');
  await B.page.evaluate(({ x, z }) => {
    const p = (window as any).__tf.state.player.position;
    p.x = x + 2.2;
    p.z = z + 3.5;
  }, aPos);
  await A.page.waitForFunction(
    () => (window as any).__tf.remotePlayers().length === 1 && !(window as any).__tf.remotePlayers()[0].sleeping,
    null,
    { timeout: 30_000 },
  );
  await B.page.waitForFunction(() => (window as any).__tf.remotePlayers().length === 1, null, { timeout: 30_000 });
  expect(await tf(A.page, 'tf.jacRigsVisible()')).toBe(1);
  expect(await tf(B.page, 'tf.jacRigsVisible()')).toBe(0);

  // Wire latency: stamp when A sends a pose and when B receives that exact pose
  await A.page.evaluate(() => {
    const w = window as any;
    w.__sent = {};
    w.__tf.net.onSend = (p: any) => {
      w.__sent[p.x.toFixed(2)] ??= Date.now();
    };
  });
  await B.page.evaluate(() => {
    const w = window as any;
    w.__recv = {};
    w.__tf.net.onPoseRecv = (_id: string, p: any) => {
      w.__recv[p.x.toFixed(2)] ??= Date.now();
    };
  });
  // SwiftShader frames starve timers: idle the render loop while measuring the wire
  for (const P of [A, B]) await P.page.evaluate(() => ((window as any).__tfIdle = true));
  await A.page.waitForTimeout(1500);
  const xs = [61.11, 62.22, 63.33, 64.44, 65.55, 66.66];
  for (const x of xs) {
    await A.page.evaluate((px) => {
      (window as any).__tf.state.player.position.x = px;
    }, x);
    await A.page.waitForTimeout(700);
  }
  const sent = (await A.page.evaluate('window.__sent')) as Record<string, number>;
  const recv = (await B.page.evaluate('window.__recv')) as Record<string, number>;
  const lat = xs
    .filter((x) => sent[x.toFixed(2)] && recv[x.toFixed(2)])
    .map((x) => recv[x.toFixed(2)]! - sent[x.toFixed(2)]!)
    .sort((a, b) => a - b);
  for (const P of [A, B]) await P.page.evaluate(() => ((window as any).__tfIdle = false));
  console.log('pose wire latency ms', lat.join(','));
  expect(lat.length).toBeGreaterThanOrEqual(4);
  expect(lat[Math.floor(lat.length / 2)]).toBeLessThan(300);

  // Phrase: B taps "Hi!" in the chat panel (real tap), A sees a remote speech bubble
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'chat' }));
  await B.page.waitForSelector('#panel [data-ph]');
  // S-348ca5c: at 956x440 the phrase row is below the panel's fold — scroll it in like a player would, then tap
  await B.page.locator('#panel .phrases [data-ph]').first().scrollIntoViewIfNeeded();
  await tap(B.cdp, await centerOf(B.page, '#panel .phrases [data-ph]'), 90);
  await A.page.waitForSelector('#speechLayer .speech-bubble.remote', { timeout: 20_000 });
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

  // Two-players screenshot on A: B stands 4 m in front of A's camera
  await A.page.evaluate((pos) => {
    const t = (window as any).__tf;
    t.state.player.position.x = pos.x;
    t.state.player.position.z = pos.z;
    t.command({ type: 'look', yaw: 0, pitch: -0.12 });
  }, aPos);
  await B.page.evaluate(({ x, z }) => {
    const t = (window as any).__tf;
    t.state.player.position.x = x - 1.7;
    t.state.player.position.z = z + 3;
    t.state.player.yaw = 3.14;
  }, aPos);
  await A.page.waitForTimeout(4500);
  await A.page.screenshot({ path: 'docs/shots/M-two-players-land.png' });

  // Offline: B disappears -> sleeper on A, grey triangle
  const bLast = await tf(B.page, '({x: tf.state.player.position.x, z: tf.state.player.position.z})');
  await A.page.waitForTimeout(1200);
  await B.browser.close();
  await A.page.waitForFunction(
    () => (window as any).__tf.net.room.members.some((m: any) => !m.online),
    null,
    { timeout: 30_000 },
  );
  await A.page.waitForFunction(
    () => (window as any).__tf.remotePlayers().some((r: any) => r.sleeping),
    null,
    { timeout: 30_000 },
  );
  const sleeper = await tf(A.page, 'tf.remotePlayers().find((r) => r.sleeping)');
  expect(Math.hypot(sleeper.x - bLast.x, sleeper.z - bLast.z)).toBeLessThan(3);
  await A.page.waitForTimeout(2500);
  await A.page.screenshot({ path: 'docs/shots/M-offline-sleeper-land.png' });
  await A.browser.close();
});
