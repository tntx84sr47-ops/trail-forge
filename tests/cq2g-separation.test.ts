/* CQ2 locomotion (COMBAT): creatures no longer stand inside one another or inside tree trunks (shared/combat/separation.ts).
   Before: 4 wolves chasing for 30 s in Family had 6.5 % of pair samples closer than 0.6 m, down to 0.01 m. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, tickMobs, type MobState } from '../shared/combat/mobs.ts';
import { BODY_R, DEFAULT_R, NO_BODY, TRUNK_R, separateMobs } from '../shared/combat/separation.ts';

const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
function chase(fam: boolean, seconds = 30) {
  const g = createGame({ seed: 41 });
  g.state.familyMode = fam;
  g.state.parental.hardcoreUnlocked = !fam;
  g.state.timeOfDay = 0.5;
  g.state.pet.task = 'idle';
  Object.assign(g.state.companions.jacqueline, { mode: 'wait', x: g.state.player.position.x - 40, z: g.state.player.position.z - 40 });
  const p = g.state.player.position;
  const e = env(g);
  for (let i = 0; i < 4; i++) spawnMob(g.state, 'touched_wolf', p.x + 12 + i, p.z + (i % 2) * 2, e);
  for (const m of ensureCombat(g.state).mobs) m.bar = m.barMax * 0.7;
  const trees = g.state.resources.filter((r) => r.kind === 'tree' && r.hp > 0);
  let close = 0;
  let samples = 0;
  let inTrunk = 0;
  let minD = 99;
  for (let t = 0; t < seconds; t += 0.05) {
    p.x += Math.sin(t * 0.3) * 0.06;
    p.z += Math.cos(t * 0.3) * 0.06;
    g.tick(0.05);
    const ms = ensureCombat(g.state).mobs.filter((m) => m.mode !== 'dissolve' && m.mode !== 'calmed');
    for (let a = 0; a < ms.length; a++)
      for (let b = a + 1; b < ms.length; b++) {
        const d = Math.hypot(ms[a]!.x - ms[b]!.x, ms[a]!.z - ms[b]!.z);
        samples++;
        if (d < 0.6) close++;
        minD = Math.min(minD, d);
      }
    for (const m of ms) for (const tr of trees) if (Math.hypot(m.x - tr.x, m.z - tr.z) < 0.35) inTrunk++;
  }
  return { close, samples, minD, inTrunk, at: JSON.stringify(ensureCombat(g.state).mobs.map((m) => [m.uid, +m.x.toFixed(6), +m.z.toFixed(6), m.mode])), mobs: ensureCombat(g.state).mobs.length };
}

describe('CQ2 locomotion: separation', () => {
  it.each([true, false])('family=%s: a chasing wolf pack keeps bodies apart and out of trunks; the chase still happens', (fam) => {
    const r = chase(fam);
    console.log('CQ2 separation', fam ? 'Family' : 'Hardcore', { ...r, at: undefined });
    expect(r.mobs).toBeGreaterThan(0);
    expect(r.close / r.samples).toBeLessThan(0.01); // was 6.5 % (Family) / 2.8 % (Hardcore)
    expect(r.minD).toBeGreaterThan(0.3); // was 0.01: two wolves inside each other
    expect(r.inTrunk).toBe(0);
    expect(chase(fam).at).toBe(r.at); // deterministic (stateHash holds wall-clock fields, so compare the creatures)
  });

  it('two wolves on the same spot split; a winding-up wolf stays planted and the other yields', () => {
    const g = createGame({ seed: 3 });
    const e = env(g);
    const p = g.state.player.position;
    const a = spawnMob(g.state, 'touched_wolf', p.x + 20, p.z, e)!;
    const b = spawnMob(g.state, 'touched_wolf', p.x + 20, p.z, e)!;
    for (let k = 0; k < 20; k++) separateMobs(g.state, [a, b], 0.05, e);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(2 * BODY_R.touched_wolf! - 1e-6);
    const c = spawnMob(g.state, 'touched_wolf', a.x + 0.2, a.z, e)!;
    a.mode = 'telegraph';
    const at = { x: a.x, z: a.z };
    for (let k = 0; k < 20; k++) separateMobs(g.state, [a, c], 0.05, e);
    expect(a.x).toBe(at.x);
    expect(a.z).toBe(at.z);
    expect(Math.hypot(a.x - c.x, a.z - c.z)).toBeGreaterThanOrEqual(2 * BODY_R.touched_wolf! - 1e-6);
  });

  it('a push never exceeds 8 m/s (no teleport); flyers and swimmers may overlap', () => {
    const g = createGame({ seed: 3 });
    const e = env(g);
    const p = g.state.player.position;
    const a = spawnMob(g.state, 'touched_boar', p.x + 20, p.z, e)!;
    const b = spawnMob(g.state, 'touched_boar', p.x + 20.01, p.z, e)!;
    const a0 = { x: a.x, z: a.z };
    separateMobs(g.state, [a, b], 0.05, e);
    expect(Math.hypot(a.x - a0.x, a.z - a0.z)).toBeLessThanOrEqual(8 * 0.05 + 1e-9);
    const bats = [spawnMob(g.state, 'cave_bat', p.x + 30, p.z, e)!, spawnMob(g.state, 'cave_bat', p.x + 30, p.z, e)!];
    const before = JSON.stringify(bats.map((m) => [m.x, m.z]));
    separateMobs(g.state, bats as MobState[], 0.05, e);
    expect(JSON.stringify(bats.map((m) => [m.x, m.z]))).toBe(before);
    expect(NO_BODY.has('cave_bat')).toBe(true);
  });

  it('a creature standing in a trunk is pushed out of it', () => {
    const g = createGame({ seed: 3 });
    const e = env(g);
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    const m = spawnMob(g.state, 'artel_thug', tree.x + 0.1, tree.z, e)!;
    for (let k = 0; k < 20; k++) separateMobs(g.state, [m], 0.05, e);
    expect(Math.hypot(m.x - tree.x, m.z - tree.z)).toBeGreaterThanOrEqual(DEFAULT_R + TRUNK_R - 1e-6);
    void tickMobs;
  });
});
