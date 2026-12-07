/* COMBAT K12 — phone perf in fights, measured against the LEAD G3 phone budget (data/perf-budget.json, lite tier) in the
   real client at 956x440 touch. Each scene: the whole frame (renderer.info draws / triangles via __tf.sceneInfo) and what
   combat layers add in the same frame (shown minus hidden, the b1-coop-boss method) — creatures are NOT in those layers:
   client/src/mobs/creature-view.ts draws each kind as one instanced batch straight in the scene (6 wolves = 1 call), so the
   honest fight cost is the whole frame and its change against the calm frame at the same spot (deltaDraws / deltaTris). Scenes: calm sand,
   Tinnik (rematch, at a wind-up), Thorn Queen, a wolf pack of 6, a dungeon wave (the root_caves + soot_fort wave mobs),
   shots in flight (12: stones, arrows, bolts, darts, nets). SwiftShader fps is NOT a phone number: logged, not judged.
   Writes docs/combat/k12-perf.json; the table is docs/combat/K12-PERF.md. One shot per scene in test-results/k12/. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const BUDGET = JSON.parse(readFileSync('data/perf-budget.json', 'utf8')).lite as { drawCalls: number; triangles: number };
const SAND = { x: 150, z: -195 }; // open sand, > 100 m from Tinnik's arena (closer, his open-world spawn joins the frame)

interface Row { bossIds?: string; scene: string; deltaDraws?: number; deltaTris?: number; draws: number; tris: number; combatDraws: number; combatTris: number; mobs: number; bosses: number; shots: number; quality: string; tier: string }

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
      return {
        scene, draws: on.drawCalls, tris: on.triangles, combatDraws: on.drawCalls - off.drawCalls, combatTris: on.triangles - off.triangles,
        mobs: st.combat.mobs.length, bosses: (st.combat.bosses ?? []).length, bossIds: (st.combat.bosses ?? []).map((b: any) => b.id).join(','), shots: st.projectiles.length, quality: st.quality,
        tier: matchMedia('(any-pointer: fine)').matches ? 'full' : 'lite',
      };
    }, scene);
    if (!best || r.draws > best.draws) best = r; // the worst frame of four
  }
  await page.screenshot({ path: `test-results/k12/${scene}.png` });
  console.log('K12', JSON.stringify(best));
  return best!;
}

async function goTo(page: Page, x: number, z: number, yaw = Math.PI / 2) {
  await page.evaluate(([x, z, yaw]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.combat.mobs.length = 0;
    st.projectiles.length = 0;
    for (const k of Object.keys(st.combat.arenas ?? {})) if (st.combat.arenas[k]?.doneAt === -1e9) delete st.combat.arenas[k]; // no rematch respawn
    if (st.combat.bosses) st.combat.bosses.length = 0;
    const p = st.player.position;
    p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    tf.command({ type: 'look', yaw, pitch: -0.25 });
  }, [x, z, yaw]);
  await page.waitForTimeout(800);
}

async function boss(page: Page, id: string, ax: number, az: number): Promise<boolean> {
  await goTo(page, ax - 12, az);
  await page.evaluate((id) => { const st = (window as any).__tf.state; (st.combat.arenas ??= {})[id] = { wins: 1, doneAt: -1e9 }; }, id);
  const ok = await page.waitForFunction((id) => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === id), id, { timeout: 30_000 }).then(() => true, () => false);
  if (!ok) return false;
  // stand 10 m from the boss, facing it; step the sim (K7-F1 pattern) until a wind-up shows its telegraph ring
  await page.evaluate((id) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === id);
    const p = st.player.position;
    p.x = b.x - 10; p.z = b.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.25 });
    for (let i = 0; i < 1200; i++) {
      const bb = st.combat.bosses.find((x: any) => x.id === id);
      if (!bb || (bb.mode === 'telegraph' && bb.t > 0.6)) break;
      tf.tick(0.05);
    }
  }, id);
  return true;
}

test('K12: fight scenes against the phone budget (956x440 touch)', async () => {
  test.setTimeout(480_000);
  mkdirSync('test-results/k12', { recursive: true });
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
  const rows: Row[] = [];
  for (const q of ['low', 'high'] as const) {
    await page.evaluate((q) => (window as any).__tf.command({ type: 'setQuality', q }), q);
    await page.waitForTimeout(2500); // the client rebuilds terrain / grass / trees for the new quality (map epoch)

    await goTo(page, SAND.x, SAND.z);
    const calm = await measure(page, `${q}-calm-sand`);
    rows.push(calm);

    if (await boss(page, 'boss_tinnik', 255, -195)) rows.push(await measure(page, `${q}-boss-tinnik`));
    else console.log('K12 Tinnik did not spawn');
    if (await boss(page, 'boss_thorn_queen', -380, -400)) rows.push(await measure(page, `${q}-boss-thorn-queen`));
    else console.log('K12 Thorn Queen did not spawn');

    const pack = (ids: string[], tag: string) =>
      page.evaluate(([ids, tag]) => {
        const tf = (window as any).__tf;
        const st = tf.state;
        const p = st.player.position;
        (ids as string[]).forEach((id, i) => {
          const x = p.x + 7 + (i % 3) * 1.8, z = p.z + (Math.floor(i / 3) - 0.5) * 2.4 + (i % 3) - 1;
          st.combat.mobs.push({ uid: `k12_${tag}_${i}`, id, x, y: tf.heightAt(x, z), z, yaw: -Math.PI / 2, mode: 'approach', t: 0, bar: 4000, barMax: 4000, home: { x, z }, target: st.activeId });
        });
      }, [ids, tag] as const);

    await goTo(page, SAND.x, SAND.z);
    await pack(['touched_wolf', 'touched_wolf', 'touched_wolf', 'touched_wolf', 'touched_wolf', 'touched_wolf'], 'wolf');
    rows.push(await measure(page, `${q}-wolf-pack-6`));

    await goTo(page, SAND.x, SAND.z);
    await pack(['harvestman_spider', 'harvestman_spider', 'cave_bat', 'artel_scout', 'artel_scout', 'artel_thug'], 'wave');
    rows.push(await measure(page, `${q}-dungeon-wave-6`));

    await goTo(page, SAND.x, SAND.z);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const p = st.player.position;
      const kinds = [{ sling: 1, tool: 'sling' }, { tool: 'bow' }, { tool: 'crossbow' }, { tool: 'dart_rifle' }, { kind: 'net', tool: 'net_gun' }, { tool: 'bow' }];
      const add = () => {
        if (st.projectiles.length >= 12) return;
        for (let i = st.projectiles.length; i < 12; i++) {
          const k = kinds[i % kinds.length]!;
          st.projectiles.push({ id: `k12s${i}_${Math.random().toString(36).slice(2, 6)}`, kind: 'dart', ...k, x: p.x + 2, y: p.y + 1.6 + (i % 3) * 0.3, z: p.z + (i - 6) * 0.4, vx: 6 + (i % 4), vy: 2, vz: 0, life: 3, trail: [] });
        }
      };
      add();
      (window as any).__k12add = add;
    });
    await page.waitForTimeout(150);
    rows.push(await measure(page, `${q}-shots-12`));

    // whole-frame change vs the calm frame at the same spot (catches anything outside the combat layers)
    for (const r of rows) if (r.scene.startsWith(q + '-') && r !== calm) { r.deltaDraws = r.draws - calm.draws; r.deltaTris = r.tris - calm.tris; }
  }
  writeFileSync('docs/combat/k12-perf.json', JSON.stringify({ budget: BUDGET, viewport: VP, renderer: 'Chromium SwiftShader (not a phone; isSoftware trims grass/reeds/undergrowth on every quality)', rows }, null, 2) + '\n');
  for (const r of rows) {
    expect(r.draws, `${r.scene}: draws within the lite budget`).toBeLessThanOrEqual(BUDGET.drawCalls);
    expect(r.tris, `${r.scene}: triangles within the lite budget`).toBeLessThanOrEqual(BUDGET.triangles);
  }
  await browser.close();
});
