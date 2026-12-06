// C-B1: mob main step on a mistreevous behaviour tree (shared/combat/mob-brain.ts) = the B1 switch, bit for bit.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, MOB_IDS } from '../shared/combat/mobs.ts';
import { hashJson } from '../shared/multi.ts';
import { mobBrain, MOB_TREE } from '../shared/combat/mob-brain.ts';
import { makeBrain } from '../shared/combat/bt.ts';

const MIX = ['touched_wolf', 'touched_boar', 'artel_thug', 'artel_archer', 'touched_raven', 'cave_bat', 'mist_wisp', 'shadow_leaper'];

/** A room fight: mobs around the player, who walks in, strikes, runs off past the leash and comes back. */
async function fight(mode: 'family' | 'hardcore', bt: string[] | undefined, night: boolean): Promise<{ hashes: string[]; modes: Set<string>; events: number }> {
  const g = createGame({ seed: 41 });
  g.command({ type: 'setFamily', on: mode === 'family' });
  if (mode === 'hardcore') g.state.parental.hardcoreUnlocked = true;
  g.state.timeOfDay = night ? 0.95 : 0.5;
  const c = ensureCombat(g.state);
  if (bt) c.bt = bt;
  const p = g.state.player.position;
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  for (let i = 0; i < 16; i++) spawnMob(g.state, MIX[i % MIX.length]!, p.x + 6 + (i % 4) * 3, p.z - 6 + Math.floor(i / 4) * 4, env);
  const hashes: string[] = [];
  const modes = new Set<string>();
  let events = 0;
  for (let k = 0; k < 40 * 20; k++) {
    if (k % 100 === 0) await new Promise<void>((r) => setImmediate(r));
    const phase = Math.floor(k / 200) % 4; // walk in, fight, run away, come back
    const dir = phase === 2 ? -1 : 1;
    if (phase !== 1) g.command({ type: 'move', x: dir, z: 0.3 } as never);
    else if (k % 20 === 0) g.command({ type: 'strike' } as never);
    g.tick(0.05);
    events += g.drainEvents().length;
    for (const m of c.mobs) modes.add(m.mode);
    if (k % 20 === 19) hashes.push(hashJson(JSON.parse(JSON.stringify({ mobs: c.mobs, rest: c.rest, tired: c.tired, vitals: g.state.vitals, pos: g.state.player.position }))));
  }
  return { hashes, modes, events };
}

describe('C-B1 mob behaviour tree', () => {
  it.each([
    ['family', false],
    ['family', true],
    ['hardcore', false],
    ['hardcore', true],
  ] as const)('%s (night=%s): tree on every mob id = the switch, every second for 40 s', async (mode, night) => {
    const a = await fight(mode, undefined, night);
    const s0 = mobBrain().steps;
    const b = await fight(mode, [...MOB_IDS], night);
    expect(mobBrain().steps - s0).toBeGreaterThan(16 * 400); // the tree really drove the mobs
    expect(b.hashes).toEqual(a.hashes);
    expect(b.events).toBe(a.events);
    // the fight really went through the main modes (not an idle-only run)
    for (const md of ['idle', 'approach', 'telegraph']) expect(a.modes.has(md)).toBe(true);
    expect(mobBrain().leaks).toBe(0);
  });

  it('off by default; the flag is per mob id and lives in the saved combat state', () => {
    const g = createGame({ seed: 1 });
    expect(ensureCombat(g.state).bt).toBeUndefined();
    ensureCombat(g.state).bt = ['touched_wolf'];
    expect(JSON.parse(JSON.stringify(g.state.combat)).bt).toEqual(['touched_wolf']);
  });

  it('the tree is the published MDSL (readable by non-programmers) and covers every main mode', () => {
    for (const md of ['idle', 'notice', 'approach', 'telegraph', 'attack', 'recover']) expect(MOB_TREE).toContain(`[InMode, "${md}"]`);
  });

  it('cost: 200 mobs on the tree stay within 2.5× the switch per tick', async () => {
    const run = (bt: boolean) => {
      const g = createGame({ seed: 9 });
      g.command({ type: 'setFamily', on: false });
      g.state.parental.hardcoreUnlocked = true;
      const c = ensureCombat(g.state);
      if (bt) c.bt = [...MOB_IDS];
      const p = g.state.player.position;
      const env = { events: [] as GameEvent[], heightAt: g.heightAt };
      for (let i = 0; i < 200; i++) {
        const m = spawnMob(g.state, MIX[i % MIX.length]!, p.x + 10 + (i % 20) * 3, p.z - 30 + Math.floor(i / 20) * 6, env);
        if (!m) c.mobs.push({ ...c.mobs[0]!, uid: `x${i}`, x: p.x + 10 + (i % 20) * 3, z: p.z - 30 + Math.floor(i / 20) * 6 });
      }
      const t0 = performance.now();
      for (let k = 0; k < 60; k++) {
        g.tick(0.05);
        g.drainEvents();
      }
      return (performance.now() - t0) / 60;
    };
    run(true); // warm up both paths
    run(false);
    const off = Math.min(run(false), run(false));
    const on = Math.min(run(true), run(true));
    console.log(`C-B1: whole tick with 200 mobs — switch ${off.toFixed(2)} ms, tree ${on.toFixed(2)} ms`);
    expect(on).toBeLessThan(off * 2.5 + 0.5);
  });

  it('adapter: deterministic random for lotto, and a leaf left RUNNING is reset and counted (never hidden state)', () => {
    let draws = 0;
    const picks: string[] = [];
    const b = makeBrain<{ r: number }>(
      `root { lotto { action [Pick, "a"] action [Pick, "b"] action [Pick, "c"] } }`,
      { actions: { Pick: (_c, s) => void picks.push(String(s)) } },
      (c) => (draws++, c.r),
      () => 0.05,
    );
    for (const r of [0.05, 0.5, 0.95, 0.05]) b.step({ r });
    expect(picks).toEqual(['a', 'b', 'c', 'a']);
    expect(draws).toBe(4);
    const w = makeBrain<object>(`root { wait [5000] }`, {}, () => 0, () => 0.05);
    w.step({});
    expect(w.leaks).toBe(1);
  });
});
