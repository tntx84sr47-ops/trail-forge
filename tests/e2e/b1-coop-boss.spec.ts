/* B1 stage 2b C3/C4 — two phones (host + guest, two browser contexts) fight one boss on the authoritative server,
   956x440, real CDP taps on the Strike button. The server owns the boss: each phone's hit lowers the same bar on both.
   Draw calls during the fight grow by at most 20. Needs `npm run build:server` (server runs with TF_TEST=1). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3876;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VP = { width: 956, height: 440 };
const ARENA = { x: 255, z: -195 }; // boss_tinnik (data/arenas.json)
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-b1-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const boss = (page: Page) => page.evaluate(() => (window as any).__tf.state.combat?.bosses?.find((b: any) => b.id === 'boss_tinnik') ?? null);
const calls = (page: Page) => page.evaluate(() => (window as any).__tf.sceneInfo().drawCalls as number);

/** Close the "Play together" panel with a real tap on its X (it opens after creating / joining a room). */
async function closePanel(page: Page, cdp: any) {
  for (let i = 0; i < 3; i++) {
    const open = await page.evaluate(() => !(document.getElementById('panel') as HTMLElement).hidden);
    if (!open) return;
    await tap(cdp, await centerOf(page, '#panel .pn-x'));
    await page.waitForTimeout(400);
  }
}

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}
const clearCards = (page: Page) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });

test('B1 coop: host and guest hit the same server-owned boss with real taps @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const A = await launch(VP, QUERY);
  const B = await launch(VP, QUERY);
  // the prologue scene card (.q1-scene, G264 phone CSS) covers the Fire orb at 956x440 — reported to Grok; hidden here
  await A.page.addStyleTag({ content: '.q1-scene{display:none!important}' });
  await B.page.addStyleTag({ content: '.q1-scene{display:none!important}' });
  for (const x of [A, B]) x.page.on('pageerror', (e) => errors.push(String(e)));

  // Hardcore rooms are for adults: both phones play an adult profile.
  for (const x of [A, B]) await x.page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult'));
  await ev(A.page, `tf.net.createRoom('hardcore', { pin: '2468' })`);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A.page, 'tf.net.room.code')) as string;
  await ev(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A.page, B.page]) await ready(p);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.members.length === 2, null, { timeout: 30_000 });
  for (const x of [A, B]) await closePanel(x.page, x.cdp);
  const ids = [(await ev(A.page, 'tf.net.playerId')) as string, (await ev(B.page, 'tf.net.playerId')) as string];
  expect(ids[0]).not.toBe(ids[1]);
  await A.page.waitForFunction(() => (window as any).__tf.state.familyMode === false, null, { timeout: 20_000 });

  // Baseline on the guest: just outside the arena, looking in, no boss yet (same terrain and scenery as the fight).
  await api(`place?room=${code}&id=${ids[0]}&x=${ARENA.x - 62}&z=${ARENA.z}`);
  await api(`place?room=${code}&id=${ids[1]}&x=${ARENA.x - 60}&z=${ARENA.z + 3}`);
  await B.page.waitForFunction((x) => Math.abs((window as any).__tf.state.player.position.x - x) < 2.5, ARENA.x - 60, { timeout: 30_000 });
  await B.page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.15 }));
  await B.page.waitForTimeout(2500);
  expect(await boss(B.page)).toBe(null);
  let calm = 0;
  for (let i = 0; i < 5; i++) {
    calm = Math.max(calm, await calls(B.page));
    await B.page.waitForTimeout(300);
  }

  // Walk both into Tinnik's arena; the server spawns him and both replicas see the same boss.
  await api(`place?room=${code}&id=${ids[0]}&x=${ARENA.x - 14}&z=${ARENA.z}`);
  await api(`place?room=${code}&id=${ids[1]}&x=${ARENA.x - 14}&z=${ARENA.z + 3}`);
  for (const p of [A.page, B.page]) await p.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 60_000 });
  expect((await boss(A.page)).uid).toBe((await boss(B.page)).uid);

  /** Stand a phone 2.2 m from the boss, facing him, until its Strike button shows; then a real tap must lower the bar. */
  const hit = async (k: 0 | 1) => {
    const me = [A, B][k]!;
    const other = [A, B][1 - k]!;
    for (let tries = 0; tries < 6; tries++) {
      const b = await boss(me.page);
      const side = k === 0 ? -1 : 1;
      const x = b.x + side * 2.2;
      const z = b.z;
      const yaw = Math.atan2(b.x - x, b.z - z);
      await api(`place?room=${code}&id=${ids[k]}&x=${x}&z=${z}&yaw=${yaw}`);
      await me.page.evaluate((yaw) => (window as any).__tf.command({ type: 'look', yaw, pitch: -0.15 }), yaw);
      const shown = await me.page
        .waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 8_000 })
        .then(() => true)
        .catch(() => false);
      if (!shown) continue;
      const before = (await boss(me.page)).bar as number;
      await tap(me.cdp, await centerOf(me.page, '#b1Strike'));
      const ok = await me.page
        .waitForFunction((b0) => ((window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.bar ?? b0) < b0, before, { timeout: 6_000 })
        .then(() => true)
        .catch(() => false);
      if (!ok) continue;
      const after = (await boss(me.page)).bar as number;
      // The other phone sees the same bar (server state, not a local guess).
      await other.page.waitForFunction((a) => Math.abs(((window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.bar ?? -1) - a) < 1.5, after, { timeout: 6_000 });
      console.log(`B1 coop: phone ${k ? 'guest' : 'host'} hit`, before, '->', after);
      return;
    }
    throw new Error(`phone ${k} could not land a hit`);
  };
  await hit(0);
  await hit(1);
  await hit(0);

  // The fight on the guest: what combat itself draws (boss, mobs, stations, telegraphs) = draw calls in the same frame
  // with the combat layers shown minus hidden; it must stay within +20. Also logged: the whole frame vs the calm edge.
  const combatCalls = () =>
    B.page.evaluate(() => {
      const tf = (window as any).__tf;
      const layers = (window as any).__tfB1.layers() as { visible: boolean }[];
      const shown = tf.sceneInfo().drawCalls as number;
      const was = layers.map((l) => l.visible);
      for (const l of layers) l.visible = false;
      const hidden = tf.sceneInfo().drawCalls as number;
      layers.forEach((l, i) => (l.visible = was[i]!));
      return { shown, hidden };
    });
  const bb = await boss(B.page);
  const me = await B.page.evaluate(() => (window as any).__tf.state.player.position);
  await B.page.evaluate((yaw) => (window as any).__tf.command({ type: 'look', yaw, pitch: -0.2 }), Math.atan2(bb.x - me.x, bb.z - me.z));
  let peak = 0;
  let whole = 0;
  for (let i = 0; i < 10; i++) {
    const c = await combatCalls();
    peak = Math.max(peak, c.shown - c.hidden);
    whole = Math.max(whole, c.shown);
    await B.page.waitForTimeout(300);
  }
  console.log('B1 coop draw calls: calm edge', calm, 'fight frame', whole, 'combat layers add', peak);
  expect(peak).toBeGreaterThan(0); // the boss is really drawn
  expect(peak).toBeLessThanOrEqual(20);
  for (const [p, name] of [[A.page, 'host'], [B.page, 'guest']] as const) {
    await closePanel(p, p === A.page ? A.cdp : B.cdp);
    await clearCards(p);
    await p.waitForTimeout(250);
    await p.screenshot({ path: `docs/shots/b1-coop-${name}-956x440.png` });
  }
  expect(errors).toEqual([]);
  await A.browser.close();
  await B.browser.close();
});
