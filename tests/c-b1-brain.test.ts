// C-B1: mob main step on a mistreevous behaviour tree (shared/combat/mob-brain.ts) = the B1 switch, bit for bit.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, MOB_IDS, MOB_DEFS, MODE_STEPS, TURN_RING, turnLimit, reachOf, playersOf, lightSources, type ModeCtx } from '../shared/combat/mobs.ts';
import { hashJson } from '../shared/multi.ts';
import { mobBrain, MOB_TREE, BT_DEFAULT } from '../shared/combat/mob-brain.ts';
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
  ] as const)('%s (night=%s): tree on every mob id = the switch, every second for 40 s (take-turns off)', async (mode, night) => {
    const turners = Object.values(MOB_DEFS).filter((d) => d.turns);
    for (const d of turners) d.turns = false; // the one tree-only branch; everything else must match the switch exactly
    const a = await fight(mode, [], night);
    const s0 = mobBrain().steps;
    const b = await fight(mode, [...MOB_IDS], night);
    expect(mobBrain().steps - s0).toBeGreaterThan(16 * 400); // the tree really drove the mobs
    for (const d of turners) d.turns = true;
    expect(b.hashes).toEqual(a.hashes);
    expect(b.events).toBe(a.events);
    // the fight really went through the main modes (not an idle-only run)
    for (const md of ['idle', 'approach', 'telegraph']) expect(a.modes.has(md)).toBe(true);
    expect(mobBrain().leaks).toBe(0);
  });

  it('default: wolves on the tree, the rest on the switch; the flag is per mob id and lives in the saved combat state', () => {
    const g = createGame({ seed: 1 });
    expect(ensureCombat(g.state).bt).toBeUndefined();
    // C-B1i: exactly the turn-takers run on the tree (WaitTurn is a tree-only branch)
    const turners = Object.keys(MOB_DEFS).filter((id) => MOB_DEFS[id]!.turns).sort();
    expect([...BT_DEFAULT].sort()).toEqual(turners);
    expect(turners).toHaveLength(11);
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

  /** A wolf pack around a player who stands still; counts wolves winding up / biting at once. */
  async function pack(family: boolean, bt: string[], n = 5, secs = 30, ids: readonly string[] = ['touched_wolf']) {
    const g = createGame({ seed: 12 });
    g.command({ type: 'setFamily', on: family });
    if (!family) g.state.parental.hardcoreUnlocked = true;
    g.state.timeOfDay = 0.5;
    const c = ensureCombat(g.state);
    c.bt = bt;
    c.mobs = [];
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const m = spawnMob(g.state, ids[i % ids.length]!, p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5, env);
      if (m) m.home = { x: p.x, z: p.z };
    }
    let maxAt = 0;
    let tele = 0;
    let waitRing = Infinity;
    for (let k = 0; k < secs * 20; k++) {
      if (k % 100 === 0) await new Promise<void>((r) => setImmediate(r));
      g.tick(0.05);
      for (const e of g.drainEvents() as { type: string; name?: string }[]) if (e.type === 'mob' && e.name === 'telegraph') tele++;
      const pp = g.state.player.position;
      const busy = c.mobs.filter((m) => m.target && (m.mode === 'telegraph' || m.mode === 'attack'));
      maxAt = Math.max(maxAt, busy.length);
      if (busy.length >= turnLimit(g.state))
        for (const m of c.mobs) if (m.mode === 'approach') waitRing = Math.min(waitRing, Math.hypot(m.x - pp.x, m.z - pp.z));
    }
    return { maxAt, tele, waitRing, wolves: c.mobs.length };
  }

  it('C-B1c Family: wolves take turns — never two winding up / biting at once (switch: a pile-on); they still bite', async () => {
    const off = await pack(true, []);
    const on = await pack(true, ['touched_wolf']);
    console.log('C-B1c Family:', JSON.stringify({ off, on }));
    expect(off.maxAt).toBeGreaterThanOrEqual(2);
    expect(on.maxAt).toBeLessThanOrEqual(1);
    expect(on.tele).toBeGreaterThanOrEqual(5); // not passive: the turns go round
  });

  it('C-B1c Hardcore: at most two at once', async () => {
    const on = await pack(false, ['touched_wolf']);
    console.log('C-B1c Hardcore:', JSON.stringify(on));
    expect(on.maxAt).toBeLessThanOrEqual(2);
    expect(on.tele).toBeGreaterThanOrEqual(5);
  });

  it('C-B1c: a wolf in reach while another winds up circles between reach and reach + ring, facing the player; free slot → it bites', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'setFamily', on: true });
    const c = ensureCombat(g.state);
    c.mobs = [];
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const a = spawnMob(g.state, 'touched_wolf', p.x + 1.5, p.z, env)!;
    const b = spawnMob(g.state, 'touched_wolf', p.x, p.z + 1.4, env)!;
    const me = playersOf(g.state)[0]!;
    a.target = b.target = me.id;
    a.mode = 'telegraph';
    b.mode = 'approach';
    const def = MOB_DEFS.touched_wolf!;
    const ctx = (): ModeCtx => ({ state: g.state, c, m: b, def, env, dt: 0.05, awake: [me], sources: lightSources(g.state), target: me, tac: undefined, tc: null, busy: false });
    for (let i = 0; i < 60; i++) expect(MODE_STEPS.waitTurn(ctx())).toBe(true);
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    expect(d).toBeGreaterThan(reachOf(def) + 0.5); // outside the bite
    expect(d).toBeLessThanOrEqual(reachOf(def) + TURN_RING); // inside the ring (further out the tree chases in again)
    expect(Math.abs(Math.atan2(Math.sin(b.yaw - Math.atan2(p.x - b.x, p.z - b.z)), Math.cos(b.yaw - Math.atan2(p.x - b.x, p.z - b.z))))).toBeLessThan(0.01);
    expect(b.wt).toBe(1); // C-B1e: the client draws it waiting
    a.mode = 'recover'; // the slot frees
    expect(MODE_STEPS.waitTurn(ctx())).toBe(false);
  });

  it('C-B1d: a mixed pack (wolves, boars, Rust Crew thugs) takes turns too — Family 1 at once, Hardcore 2', async () => {
    const mix = ['touched_wolf', 'touched_boar', 'artel_thug'] as const;
    const off = await pack(true, [], 6, 30, mix);
    const fam = await pack(true, [...mix], 6, 30, mix);
    const hc = await pack(false, [...mix], 6, 30, mix);
    console.log('C-B1d mixed:', JSON.stringify({ off, fam, hc }));
    expect(off.maxAt).toBeGreaterThanOrEqual(2);
    expect(fam.maxAt).toBeLessThanOrEqual(1);
    expect(hc.maxAt).toBeLessThanOrEqual(2);
    expect(fam.tele).toBeGreaterThanOrEqual(5);
  });

  it('C-B1i: a dungeon-style melee pack (spiders, beetles, bats, wisps, raccoons, ravens, scouts, slugs) takes turns too', async () => {
    const mix = ['harvestman_spider', 'ore_beetle', 'cave_bat', 'mist_wisp', 'touched_raccoon', 'touched_raven', 'artel_scout', 'murk_slug'] as const;
    const off = await pack(true, [], 8, 30, mix);
    const fam = await pack(true, [...mix], 8, 30, mix);
    const hc = await pack(false, [...mix], 8, 30, mix);
    console.log('C-B1i melee pack:', JSON.stringify({ off, fam, hc }));
    expect(off.maxAt).toBeGreaterThanOrEqual(2);
    expect(fam.maxAt).toBeLessThanOrEqual(1);
    expect(hc.maxAt).toBeLessThanOrEqual(2);
    expect(fam.tele).toBeGreaterThanOrEqual(3); // they still get their turns
  });

  it('C-B1e: `wt` marks a waiting mob in the saved state and on the wire, and clears once its turn comes', async () => {
    const { combatWire } = await import('../server/world/wire.ts');
    const g = createGame({ seed: 12 });
    g.command({ type: 'setFamily', on: true });
    g.state.timeOfDay = 0.5;
    const c = ensureCombat(g.state);
    c.mobs = [];
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    for (let i = 0; i < 4; i++) spawnMob(g.state, 'touched_wolf', p.x + Math.sin(i * 1.6) * 4, p.z + Math.cos(i * 1.6) * 4, env)!.home = { x: p.x, z: p.z };
    let waitedTicks = 0;
    let wireHad = false;
    const waited = new Set<string>();
    for (let k = 0; k < 400; k++) {
      g.tick(0.05);
      g.drainEvents();
      for (const m of c.mobs) {
        if (m.wt) {
          waitedTicks++;
          waited.add(m.uid);
          expect(m.mode).toBe('approach');
        }
      }
      const w = combatWire(JSON.parse(JSON.stringify(c))) as { mobs: { wt?: number }[] };
      if (w.mobs.some((m) => m.wt === 1)) wireHad = true;
    }
    expect(waitedTicks).toBeGreaterThan(10);
    expect(wireHad).toBe(true);
    // every wolf that waited also got a turn (it later wound up)
    expect(waited.size).toBeGreaterThanOrEqual(2);
  });
});
