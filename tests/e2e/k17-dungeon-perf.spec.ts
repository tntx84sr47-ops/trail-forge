/* COMBAT K17 — the K12 phone-budget table, now inside real dungeons (QUEUE-COMBAT-3). There is no interior layer in the
   game yet (docs/world/SPACES.md: a dungeon is a surface strip — boss room, 70 m corridor, door), so "inside" means the
   real space at its real place in this world: root_caves and soot_fort, a real run started by stepping on the door (the
   dungeon logic spawns room 0), and the boss room (the run moved to its last room, the boss let out of its hold), both
   at a wind-up. Same method as K12: whole frame (renderer.info via __tf.sceneInfo), what combat layers add in the same
   frame, and the change against the calm frame at the same door. Low and High, 956x440 touch, SwiftShader (not a phone).
   Writes docs/combat/k17-dungeon-perf.json; the rows go into docs/combat/K12-PERF.md. Shots in test-results/k17/. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const BUDGET = JSON.parse(readFileSync('data/perf-budget.json', 'utf8')).lite as { drawCalls: number; triangles: number };
const DUNGEONS = ['root_caves', 'soot_fort'];

interface Row { scene: string; draws: number; tris: number; combatDraws: number; combatTris: number; deltaDraws?: number; deltaTris?: number; mobs: number; bosses: number; room?: number; quality: string; at?: string }

async function measure(page: Page, scene: string): Promise<Row> {
  let best: Row | null = null;
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(250);
    const r = await page.evaluate((scene) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const layers = (window as any).__tfB1.layers() as { visible: boolean }[];
      const on = tf.sceneInfo();
      const was = layers.map((l) => l.visible);
      for (const l of layers) l.visible = false;
      const off = tf.sceneInfo();
      layers.forEach((l, k) => (l.visible = was[k]!));
      const p = st.player.position;
      return { scene, draws: on.drawCalls, tris: on.triangles, combatDraws: on.drawCalls - off.drawCalls, combatTris: on.triangles - off.triangles, mobs: st.combat.mobs.length, bosses: (st.combat.bosses ?? []).length, quality: st.quality, at: `${p.x.toFixed(0)},${p.z.toFixed(0)}` };
    }, scene);
    if (!best || r.draws > best.draws) best = r;
  }
  await page.screenshot({ path: `test-results/k17/${scene}.png` });
  console.log('K17', JSON.stringify(best));
  return best!;
}

/** Stand at (x, z) looking toward (tx, tz). */
const stand = (page: Page, x: number, z: number, tx: number, tz: number) =>
  page.evaluate(([x, z, tx, tz]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(tx - x, tz - z), pitch: -0.25 });
  }, [x, z, tx, tz]);

/** Step the sim (K7-F1: SwiftShader game time is slow) until `cond` holds or `sec` game seconds pass. */
const stepUntil = (page: Page, cond: string, sec: number) =>
  page.evaluate(([cond, sec]) => {
    const tf = (window as any).__tf;
    const f = new Function('st', `return (${cond});`) as (st: any) => boolean;
    for (let t = 0; t < (sec as number); t += 0.05) {
      if (f(tf.state)) return true;
      tf.tick(0.05);
    }
    return f(tf.state);
  }, [cond, sec] as const);

test('K17: real dungeon spaces against the phone budget (956x440 touch)', async () => {
  test.setTimeout(600_000);
  mkdirSync('test-results/k17', { recursive: true });
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.familyMode = true;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  const world = await page.evaluate(() => ({ v: (window as any).__tf.state.worldV ?? 1, map: (window as any).__tf.state.mapId ?? '' }));
  const rows: Row[] = [];
  for (const q of ['low', 'high'] as const) {
    await page.evaluate((q) => (window as any).__tf.command({ type: 'setQuality', q }), q);
    await page.waitForTimeout(2500);
    for (const id of DUNGEONS) {
      const g = await page.evaluate((id) => (window as any).__tfB1.dg(id, (window as any).__tf.state), id);
      expect(g, `${id} exists in this world`).toBeTruthy();
      const boss = g.rooms[g.rooms.length - 1];
      // a fresh dungeon: no run, no mobs, no bosses
      await page.evaluate((id) => {
        const st = (window as any).__tf.state;
        st.combat.mobs.length = 0;
        if (st.combat.bosses) st.combat.bosses.length = 0;
        if (st.combat.dungeons) delete st.combat.dungeons[id];
      }, id);
      // calm: 14 m outside the door, looking in (the run has not started)
      const ax = g.door.x - boss.x, az = g.door.z - boss.z, al = Math.hypot(ax, az) || 1;
      const out = { x: g.door.x + (ax / al) * 14, z: g.door.z + (az / al) * 14 };
      await stand(page, out.x, out.z, boss.x, boss.z);
      await page.waitForTimeout(1500);
      const calm = await measure(page, `${q}-${id}-calm-door`);
      rows.push(calm);
      // the run: step on the door, the dungeon spawns room 0; look into the room at its first wind-up
      await stand(page, g.door.x, g.door.z, boss.x, boss.z);
      const started = await stepUntil(page, `st.combat.dungeons && st.combat.dungeons['${id}'] && st.combat.dungeons['${id}'].run && st.combat.mobs.length > 0`, 20);
      console.log('K17', id, 'run started with mobs:', started);
      const r0 = g.rooms[0];
      await stand(page, r0.x + (ax / al) * 9, r0.z + (az / al) * 9, r0.x, r0.z);
      await stepUntil(page, `st.combat.mobs.some((m) => m.mode === 'telegraph')`, 15);
      const wave = await measure(page, `${q}-${id}-room0-${g.rooms[0].kind}`);
      wave.room = 0;
      rows.push(wave);
      // the boss room: the run jumps to its last room (as if the rooms were cleared), the boss comes out of its hold
      await page.evaluate(([id, last]) => {
        const st = (window as any).__tf.state;
        const rec = st.combat.dungeons[id as string];
        rec.room = last;
        rec.waved = false; rec.live = []; rec.st = [];
        st.combat.mobs.length = 0;
      }, [id, g.rooms.length - 1] as const);
      await stand(page, boss.x + (ax / al) * 10, boss.z + (az / al) * 10, boss.x, boss.z);
      const up = await stepUntil(page, `(st.combat.bosses || []).some((b) => b.id === '${g.boss}' && b.mode === 'telegraph' && b.t > 0.5)`, 40);
      console.log('K17', id, 'boss', g.boss, 'at a wind-up:', up);
      const br = await measure(page, `${q}-${id}-boss-room`);
      br.room = g.rooms.length - 1;
      rows.push(br);
      for (const r of [wave, br]) { r.deltaDraws = r.draws - calm.draws; r.deltaTris = r.tris - calm.tris; }
    }
  }
  writeFileSync('docs/combat/k17-dungeon-perf.json', JSON.stringify({ budget: BUDGET, viewport: VP, world, renderer: 'Chromium SwiftShader (not a phone)', note: 'no interior layer exists yet (docs/world/SPACES.md): real surface dungeon spaces', rows }, null, 2) + '\n');
  for (const r of rows) {
    expect(r.draws, `${r.scene}: draws within the lite budget`).toBeLessThanOrEqual(BUDGET.drawCalls);
    expect(r.tris, `${r.scene}: triangles within the lite budget`).toBeLessThanOrEqual(BUDGET.triangles);
  }
  await browser.close();
});
