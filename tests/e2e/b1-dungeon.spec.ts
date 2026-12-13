/* B1 K4 — one dungeon run with two phones (host + guest, two browser contexts) on the authoritative server, 956x440.
   Flooded Shrine in a Hardcore room: the door starts the run (banner on both phones), the wave and the mini-boss are
   cleared with real CDP taps on the Strike button, the guest lights the three moon plates (both phones see them lit),
   Tinnik appears only in the boss room and is beaten by taps from both phones; both see "Dungeon cleared".
   Members are moved with the TF_TEST `place` hook (as in b1-coop-boss). Needs `npm run build:server`. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3883;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VP = { width: 956, height: 440 };
const ID = 'flooded_shrine';
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-b1k4-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const rec = (page: Page) => page.evaluate((id) => (window as any).__tf.state.combat?.dungeons?.[id] ?? null, ID);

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

test('B1 K4: Flooded Shrine run with two phones — door, wave, plates, mini-boss, Tinnik, real taps @956x440', async () => {
  test.setTimeout(1_200_000);
  const errors: string[] = [];
  const A = await launch(VP, QUERY);
  const B = await launch(VP, QUERY);
  // the prologue scene card (.q1-scene, G264 phone CSS) covers the Fire orb at 956x440 — reported to Grok; hidden here
  await A.page.addStyleTag({ content: '.q1-scene{display:none!important}' });
  await B.page.addStyleTag({ content: '.q1-scene{display:none!important}' });
  const P = [A, B];
  for (const x of P) x.page.on('pageerror', (e) => errors.push(String(e)));
  for (const x of P) await x.page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult'));
  await ev(A.page, `tf.net.createRoom('hardcore', { pin: '2468' })`);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A.page, 'tf.net.room.code')) as string;
  await ev(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const x of P) await ready(x.page);
  await A.page.waitForFunction(() => (window as any).__tf?.net?.room?.members.length === 2, null, { timeout: 30_000 });
  for (const x of P) await closePanel(x.page, x.cdp);
  const ids = [(await ev(A.page, 'tf.net.playerId')) as string, (await ev(B.page, 'tf.net.playerId')) as string];
  await A.page.waitForFunction(() => (window as any).__tf.state.familyMode === false, null, { timeout: 20_000 });
  const g = await A.page.evaluate((id) => (window as any).__tfB1.dg(id, (window as any).__tf.state), ID);
  const place = (k: number, x: number, z: number, yaw = 0) => api(`place?room=${code}&id=${ids[k]}&x=${x}&z=${z}&yaw=${yaw}`);
  const look = (k: number, yaw: number, pitch = -0.2) => P[k]!.page.evaluate(([yaw, pitch]) => (window as any).__tf.command({ type: 'look', yaw, pitch }), [yaw, pitch]);
  const room = async () => ((await rec(A.page))?.room ?? -1) as number;

  // 1) The door starts the run on the server; both phones get the banner and the run in their replica.
  const n0 = await Promise.all(P.map((x) => x.page.evaluate(() => (window as any).__tfB1.banner.shown as number)));
  await place(0, g.door.x, g.door.z);
  await place(1, g.door.x + 1, g.door.z + 1);
  for (const [k, x] of P.entries()) {
    await x.page.waitForFunction((id) => (window as any).__tf.state.combat?.dungeons?.[id]?.run === true, ID, { timeout: 30_000 });
    await x.page.waitForFunction((n) => (window as any).__tfB1.banner.shown > n, n0[k], { timeout: 15_000 });
  }
  console.log('B1 K4 banner:', await B.page.evaluate(() => (window as any).__tfB1.banner.last));

  /** Clear the current wave / mini room with real Strike taps from both phones (stand 1.8 m from a mob, facing it). */
  const clearMobs = async (want: number, label: string) => {
    const center = g.rooms[want - 1];
    let taps = 0;
    // ==== LIVEOPS ==== E2E-RED-DIG: the CQ2-c pike swims ~20 m off after each lunge (PIKE_DEEP 3 s at run 6.5 m/s), so
    // the mini-boss room needs a wider search (the 45 m leash) and more rounds than the old 25 m / 160.
    for (let i = 0; i < 320 && (await room()) < want; i++) {
      const k = i % 2;
      const me = P[k]!;
      const mob = await me.page.evaluate(
        ([cx, cz]) =>
          ((window as any).__tf.state.combat?.mobs ?? [])
            .filter((m: any) => m.mode !== 'calmed' && m.mode !== 'dissolve' && Math.hypot(m.x - cx, m.z - cz) < 45) // ==== LIVEOPS ==== was 25
            .sort((a: any, b: any) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0] ?? null,
        [center.x, center.z],
      );
      if (!mob) {
        await place(k, center.x + k, center.z);
        await me.page.waitForTimeout(400);
        continue;
      }
      const x = mob.x - 1.8 + k * 0.4;
      const z = mob.z + (k ? 0.5 : -0.5);
      const yaw = Math.atan2(mob.x - x, mob.z - z);
      await place(k, x, z, yaw);
      await look(k, yaw);
      const shown = await me.page
        .waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 3_000 })
        .then(() => true)
        .catch(() => false);
      if (!shown) continue;
      await tap(me.cdp, await centerOf(me.page, '#b1Strike'));
      taps++;
      await me.page.waitForTimeout(350);
    }
    expect(await room(), label).toBeGreaterThanOrEqual(want);
    console.log(`B1 K4 ${label}: cleared with ${taps} real Strike taps`);
  };

  // 2) Wave room.
  await place(0, g.rooms[0].x, g.rooms[0].z);
  await place(1, g.rooms[0].x + 1, g.rooms[0].z);
  await A.page.waitForFunction((id) => ((window as any).__tf.state.combat?.mobs ?? []).length > 0 || (window as any).__tf.state.combat?.dungeons?.[id]?.room > 0, ID, { timeout: 20_000 });
  await clearMobs(1, 'wave');

  // 3) Moon plates: the guest stands on each plate; both phones see the signs light up (server state).
  const plates = g.rooms[1].stations as { x: number; z: number }[];
  expect(plates).toHaveLength(3);
  for (const [i, s] of plates.entries()) {
    await place(1, s.x, s.z);
    await place(0, g.rooms[1].x - 5, g.rooms[1].z - 1, Math.atan2(g.rooms[1].x - (g.rooms[1].x - 5), 1));
    for (const x of P) await x.page.waitForFunction(([id, i]) => ((window as any).__tf.state.combat?.dungeons?.[id]?.st?.[i] ?? 0) >= 1 || (window as any).__tf.state.combat?.dungeons?.[id]?.room > 1, [ID, i] as const, { timeout: 20_000 });
    if (i === 1) {
      // Host looks at the plates: two lit, one dark. Combat layers (stations included) add at most 20 draw calls.
      const yaw = Math.atan2(g.rooms[1].x - (g.rooms[1].x - 5), g.rooms[1].z - (g.rooms[1].z - 1));
      await look(0, yaw, -0.45);
      await A.page.waitForTimeout(600);
      const c = await A.page.evaluate(() => {
        const tf = (window as any).__tf;
        const layers = (window as any).__tfB1.layers() as { visible: boolean }[];
        const shown = tf.sceneInfo().drawCalls as number;
        const was = layers.map((l) => l.visible);
        for (const l of layers) l.visible = false;
        const hidden = tf.sceneInfo().drawCalls as number;
        layers.forEach((l, j) => (l.visible = was[j]!));
        return shown - hidden;
      });
      console.log('B1 K4 combat layers add', c, 'draw calls in the plate room');
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThanOrEqual(20);
      await clearCards(A.page);
      await A.page.screenshot({ path: 'docs/shots/b1-dungeon-plates-956x440.png' });
    }
  }
  await A.page.waitForFunction((id) => (window as any).__tf.state.combat?.dungeons?.[id]?.room >= 2, ID, { timeout: 20_000 });

  // 4) Mini-boss room (a big pike + a wisp).
  await place(0, g.rooms[2].x, g.rooms[2].z);
  await place(1, g.rooms[2].x + 1, g.rooms[2].z);
  await clearMobs(3, 'mini-boss');

  // 5) Boss room: Tinnik appears only now (held during the run); both phones strike until he is beaten.
  const bossOf = (page: Page) => page.evaluate((id) => ((window as any).__tf.state.combat?.bosses ?? []).find((b: any) => b.id === id) ?? null, g.boss);
  await place(0, g.rooms[3].x - 14, g.rooms[3].z);
  await place(1, g.rooms[3].x - 14, g.rooms[3].z + 3);
  for (const x of P) await x.page.waitForFunction((id) => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === id), g.boss, { timeout: 60_000 });
  // K5: the Hardcore bar is long (x3, +50 % for the second member): both phones tap on every melee cooldown and are
  // moved only when the boss walked away from them (or a knock-out carried them to camp).
  let hits = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 600_000) {
    const b = await bossOf(A.page);
    if (!b || b.mode === 'defeated' || b.mode === 'calmed') break;
    for (const k of [0, 1]) {
      const me = P[k]!;
      const pos = await me.page.evaluate(() => (window as any).__tf.state.player.position);
      if (Math.hypot(pos.x - b.x, pos.z - b.z) > 3.2) {
        const x = b.x + (k ? 2.2 : -2.2);
        const yaw = Math.atan2(b.x - x, 0);
        await place(k, x, b.z, yaw);
        await look(k, yaw, -0.15);
        continue;
      }
      await look(k, Math.atan2(b.x - pos.x, b.z - pos.z), -0.15);
      if (await me.page.evaluate(() => (document.getElementById('b1Strike') as HTMLButtonElement).hidden)) continue;
      await tap(me.cdp, await centerOf(me.page, '#b1Strike'));
      hits++;
    }
    await A.page.waitForTimeout(300);
  }
  for (const x of P) await x.page.waitForFunction((id) => ((window as any).__tf.state.combat?.dungeons?.[id]?.wins ?? 0) >= 1, ID, { timeout: 30_000 });
  console.log('B1 K4 boss: beaten with', hits, 'real Strike taps; banner:', await A.page.evaluate(() => (window as any).__tfB1.banner.last));
  for (const x of P) expect(await x.page.evaluate(() => (window as any).__tfB1.banner.last as string)).toMatch(/cleared|пройдено/);
  // Both stand in the boss room looking at the beaten Tinnik for the end shots.
  const fin = await bossOf(A.page);
  if (fin) {
    for (const k of [0, 1]) {
      const x = fin.x - 7;
      const z = fin.z + (k ? 2 : -2);
      const yaw = Math.atan2(fin.x - x, fin.z - z);
      await place(k, x, z, yaw);
      await look(k, yaw, -0.2);
    }
    await A.page.waitForTimeout(1500);
  }
  for (const [x, name] of [[A, 'host'], [B, 'guest']] as const) {
    await closePanel(x.page, x.cdp);
    await clearCards(x.page);
    await x.page.waitForTimeout(250);
    await x.page.screenshot({ path: `docs/shots/b1-dungeon-${name}-956x440.png` });
  }
  expect(errors).toEqual([]);
  await A.browser.close();
  await B.browser.close();
});
