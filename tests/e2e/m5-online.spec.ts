import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, touch } from './helpers/touch';
import { fingerWalk } from './helpers/finger-walk'; // ==== LIVEOPS ==== online walking needs a real finger

const PORT = 3862;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-')) }, // ==== LIVEOPS ==== TF_TEST: /tf-test/place
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

async function unblock(page: any) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    document.getElementById('tutSkip')?.click(); // ==== LIVEOPS ==== the tutorial holds the stick
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); // ==== LIVEOPS ==== the story card covers Action
  });
}

test('M5: two players on protocol v2 chop, craft, see each other; a dropped player sleeps', async () => {
  test.setTimeout(480_000);
  const A = await launch({ width: 956, height: 440 }, QUERY); // ==== LIVEOPS ==== the target phone (portrait sat the quest bar on Action)
  const B = await launch({ width: 956, height: 440 }, QUERY);

  await tf(A.page, `tf.net.createRoom('family')`);
  await A.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code = await tf(A.page, 'tf.net.room.code');
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await tf(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`);

  // both clients reboot into the server's world and start the replica
  for (const p of [A.page, B.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 120_000 });
    await unblock(p);
  }
  await A.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  expect(await tf(A.page, 'tf.net.version')).toBe(2);
  expect(await tf(B.page, 'tf.online.isHost')).toBe(false);
  expect(await tf(A.page, 'tf.online.isHost')).toBe(true);
  const bId = await tf(B.page, 'tf.net.playerId');
  expect(await tf(B.page, 'tf.state.activeId')).toBe(bId);

  // B walks to the nearest tree through the server
  await B.page.waitForFunction(() => (window as any).__tf.state.resources?.some((r: any) => r.kind === 'tree' && r.hp > 0), null, { timeout: 60_000 }); // ==== LIVEOPS ==== the world's trees arrive with the first frames
  const tree = await tf(
    B.page,
    `(() => { const p = tf.state.player.position; return tf.state.resources.filter(r => r.kind === 'tree' && r.hp > 0).map(r => ({x:r.x,z:r.z,d:Math.hypot(r.x-p.x,r.z-p.z)})).sort((a,b)=>a.d-b.d)[0]; })()`,
  );
  // ==== LIVEOPS ==== online, a scripted 'move' / 'look' is overwritten every frame by the stick + camera: B walks with a
  // real finger (the server sees it, checked below), then the server test hook puts B next to the trunk to chop
  // (finding a path round trees is not what M5 tests; d1-live covers walking).
  const b0 = await tf(B.page, 'JSON.stringify(tf.state.player.position)');
  await tf(B.page, `tf.command({ type: 'openPanel', panel: null })`); // the Together panel opens after a join and would take the finger
  await B.page.waitForTimeout(400);
  await fingerWalk(B.page, B.cdp, null, 0, 2500);
  expect(await tf(B.page, `Math.hypot(tf.state.player.position.x - ${JSON.parse(b0).x}, tf.state.player.position.z - ${JSON.parse(b0).z})`)).toBeGreaterThan(1);
  const near = { x: tree.x + 1.2, z: tree.z };
  expect((await fetch(`http://127.0.0.1:${PORT}/tf-test/place?room=${code}&id=${bId}&x=${near.x}&z=${near.z}&yaw=${Math.atan2(-1.2, 0)}`)).ok).toBe(true);
  await B.page.waitForFunction(([x, z]) => { const p = (window as any).__tf.state.player.position; return Math.hypot(p.x - x, p.z - z) < 1.5; }, [near.x, near.z], { timeout: 30_000 });
  await B.page.waitForTimeout(1500);
  await tf(B.page, `tf.command({ type: 'look', yaw: Math.atan2(${tree.x} - tf.state.player.position.x, ${tree.z} - tf.state.player.position.z), pitch: 0 })`);

  // A sees B's server position move (poses at 10 Hz)
  await A.page.waitForFunction(
    (id) => {
      const r = (window as any).__tf.remotePlayers().find((q: any) => q.id === id);
      return !!r && Math.hypot(r.x, r.z) > 0;
    },
    bId,
    { timeout: 60_000 },
  );

  const wood0 = await tf(B.page, `(tf.state.inventory.find(i => i.id === 'wood') || {qty:0}).qty`);
  const woodA0 = await tf(A.page, `(tf.state.inventory.find(i => i.id === 'wood') || {qty:0}).qty`);
  await B.page.waitForSelector('[data-btn=action]:not([hidden])', { timeout: 60_000 });
  await B.page.screenshot({ path: 'docs/shots/M5-guest-chop-956x440.png' });
  // ==== LIVEOPS ==== chopping is hold-to-work and the wood falls as a pile (T29-drops): hold Action until B's replica shows
  // a new pile, then B steps onto it (server test hook) and the bag grows.
  const piles0 = (await tf(B.page, 'JSON.stringify((tf.state.drops || []).map(d => d.id))')) as string;
  const action = await centerOf(B.page, '[data-btn=action]');
  await touch(B.cdp, 'touchStart', [{ ...action, id: 1 }]);
  const pile = (await (await B.page.waitForFunction((was: string) => {
    const old = JSON.parse(was) as string[];
    const d = ((window as any).__tf.state.drops || []).find((x: any) => !old.includes(x.id) && x.item === 'wood');
    return d ? { x: d.x, z: d.z } : null;
  }, piles0, { timeout: 120_000, polling: 100 })).jsonValue()) as { x: number; z: number };
  await touch(B.cdp, 'touchEnd', []);
  expect((await fetch(`http://127.0.0.1:${PORT}/tf-test/place?room=${code}&id=${bId}&x=${pile.x}&z=${pile.z}`)).ok).toBe(true);
  await B.page.waitForFunction(
    (w0) => ((window as any).__tf.state.inventory.find((i: any) => i.id === 'wood') || { qty: 0 }).qty > w0,
    wood0,
    { timeout: 90_000 },
  );
  expect(await tf(A.page, `(tf.state.inventory.find(i => i.id === 'wood') || {qty:0}).qty`)).toBe(woodA0);

  // craft planks as the guest; the host's queue stays empty
  const planks0 = await tf(B.page, `(tf.state.inventory.find(i => i.id === 'plank') || {qty:0}).qty`);
  await tf(B.page, `tf.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 })`);
  await B.page.waitForFunction(
    (p0) => ((window as any).__tf.state.inventory.find((i: any) => i.id === 'plank') || { qty: 0 }).qty > p0,
    planks0,
    { timeout: 120_000 },
  );
  expect(await tf(A.page, 'tf.state.craftQueue.length')).toBe(0);

  await A.page.screenshot({ path: 'docs/shots/M5-host-sees-guest-956x440.png' });

  // B drops: A sees B offline and asleep at its last pose
  await B.context.close();
  await A.page.waitForFunction(
    (id) => (window as any).__tf.net.room.members.find((m: any) => m.id === id)?.online === false,
    bId,
    { timeout: 60_000 },
  );
  expect(await tf(A.page, `tf.state.players['${bId}'].online`)).toBe(false);
  await A.page.screenshot({ path: 'docs/shots/M5-guest-offline-956x440.png' });
  await A.browser.close();
});

test('M5: v1 server still works (fallback)', async () => {
  test.setTimeout(120_000);
  const v1 = spawn('node', ['server/tf/standalone.mjs'], {
    env: { ...process.env, PORT: '3863', TF_DATA: mkdtempSync(join(tmpdir(), 'tf1-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1200));
  try {
    const A = await launch({ width: 390, height: 844 }, `?server=ws://127.0.0.1:3863/tf-ws`);
    await tf(A.page, `tf.net.createRoom('family')`);
    await A.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
    expect(await tf(A.page, 'tf.net.version')).toBe(1);
    await A.browser.close();
  } finally {
    v1.kill();
  }
});
