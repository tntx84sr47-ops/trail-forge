/* B1 K8 — mob behaviour depth: packs notice together and regroup when broken, territory leash, predators scare prey;
   tick-cost benchmark (60 active mobs) and a headless 30-minute ecosystem soak. */
import { LEGACY_SKY_CLOCK } from '../shared/world-climate.ts'; // whole days in a few hundred sim seconds: the legacy 4.8-minute sky clock
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { AnimalState, Game, GameEvent } from '../shared/types.ts';
import { MAX_MOBS, MOB_DEFS, ensureCombat, hurtMob, spawnMob, tickMobs, type CombatEnv, type MobState } from '../shared/combat/mobs.ts';
import { ALERT_R, LEASH, PREY_R, REGROUP_SEC, regrouping, tagPack } from '../shared/combat/ecology.ts';
import { RoomSim } from '../server/world/room-sim.ts';

const env = (g: Game): CombatEnv => ({ events: [] as GameEvent[], heightAt: g.heightAt });
function world(seed = 21): Game {
  const g = createGame({ seed, skyClock: LEGACY_SKY_CLOCK });
  g.state.familyMode = true;
  g.state.timeOfDay = 0.5; // midday: the Murk is not involved unless a test wants it
  return g;
}
/** A group of `n` mobs of `id` around (x, z), tagged as one pack like the spawner does. */
function pack(g: Game, id: string, n: number, x: number, z: number): MobState[] {
  const e = env(g);
  const out: MobState[] = [];
  for (let i = 0; i < n; i++) out.push(spawnMob(g.state, id, x + i * 1.5, z + (i % 2) * 1.5, e)!);
  tagPack(out);
  return out;
}
const run = (g: Game, sec: number, e = env(g), each?: () => void) => {
  for (let t = 0; t < sec; t += 0.05) {
    each?.();
    tickMobs(g.state, 0.05, e);
  }
  return e;
};

describe('B1 K8: packs', () => {
  it('when one wolf notices the player, packmates within 14 m join; a wolf of another pack does not', () => {
    const g = world();
    const p = g.state.player.position;
    const wolves = pack(g, 'touched_wolf', 3, p.x + 30, p.z);
    const stranger = spawnMob(g.state, 'touched_wolf', p.x + 30 + ALERT_R - 4, p.z + 2, env(g))!;
    for (const m of [...wolves, stranger]) m.yaw = Math.atan2(p.x - m.x, p.z - m.z) + Math.PI; // facing away: unseen
    // the lead turns round and sees the player
    wolves[0]!.yaw = Math.atan2(p.x - wolves[0]!.x, p.z - wolves[0]!.z);
    p.x = wolves[0]!.x - 20;
    run(g, 0.1);
    expect(wolves[0]!.target).toBe(g.state.activeId);
    expect(wolves[1]!.target).toBe(g.state.activeId);
    expect(wolves[2]!.target).toBe(g.state.activeId);
    expect(stranger.target).toBeNull();
  });

  it('a pack that loses half its members regroups: the rest drop the target, run home and ignore the player a while', () => {
    const g = world();
    const p = g.state.player.position;
    const wolves = pack(g, 'touched_wolf', 4, p.x + 6, p.z);
    for (const m of wolves) {
      m.target = g.state.activeId;
      m.mode = 'approach';
    }
    const e = env(g);
    hurtMob(g.state, wolves[0]!, 9999, e, 'net');
    expect(wolves.slice(1).every((m) => m.target === g.state.activeId)).toBe(true); // one of four: not yet
    hurtMob(g.state, wolves[1]!, 9999, e, 'net');
    for (const m of wolves.slice(2)) {
      expect(m.target).toBeNull();
      expect(regrouping(m)).toBe(true);
      expect(m.mode).toBe('idle');
    }
    run(g, REGROUP_SEC - 1);
    expect(wolves.slice(2).every((m) => m.target === null)).toBe(true); // still regrouping next to the player
    run(g, 3);
    expect(wolves.slice(2).every((m) => !regrouping(m))).toBe(true);
  });
});

describe('B1 K8: territory', () => {
  it('a chase stops past the leash and the mob walks back home', () => {
    const g = world();
    const p = g.state.player.position;
    const boar = spawnMob(g.state, 'touched_boar', p.x + 10, p.z, env(g))!;
    boar.target = g.state.activeId;
    boar.mode = 'approach';
    // the player keeps running away along +z at 6 m/s
    run(g, 20, env(g), () => {
      p.z += 0.3;
    });
    const d = Math.hypot(boar.x - boar.home.x, boar.z - boar.home.z);
    expect(d).toBeLessThanOrEqual(LEASH + 2);
    expect(boar.target).toBeNull();
    run(g, 20, env(g), () => (p.z += 0.3));
    expect(Math.hypot(boar.x - boar.home.x, boar.z - boar.home.z)).toBeLessThan(12);
  });
});

describe('B1 K8: predator vs prey', () => {
  it('deer near a touched wolf bolt away from it; a heron (water bird) and far animals are left alone', () => {
    const g = world();
    const base = g.state.animals[0] as AnimalState;
    const p = g.state.player.position;
    const at = (kind: string, dx: number) => ({ ...base, id: `t_${kind}_${dx}`, kind, x: p.x + 100 + dx, z: p.z + 100, fear: 0, yaw: 0, dead: false });
    g.state.animals.length = 0;
    const deer = at('deer', 6);
    const heron = at('heron', -5);
    const far = at('deer', PREY_R + 10);
    g.state.animals.push(deer, heron, far);
    spawnMob(g.state, 'touched_wolf', p.x + 100, p.z + 100, env(g));
    run(g, 0.05);
    expect(deer.fear).toBeGreaterThan(2);
    expect(Math.sin(deer.yaw)).toBeGreaterThan(0.9); // heading +x, away from the wolf
    expect(heron.fear).toBe(0);
    expect(far.fear).toBe(0);
  });
});

describe('B1 K8: cost and soak', () => {
  it('tick cost: 60 active mobs (wolves, boars, wisps, crew) around 3 players ≤ 1.5 ms per tick (median)', () => {
    const g = world(31);
    const st = g.state;
    const c = ensureCombat(st);
    const p = st.player.position;
    const kinds = ['touched_wolf', 'touched_boar', 'mist_wisp', 'artel_thug', 'cave_bat', 'touched_raven'];
    // spawnMob keeps the 12-mob world cap; the benchmark adds clones directly (worst case far above the cap)
    const proto = spawnMob(st, 'touched_wolf', p.x + 10, p.z, env(g))!;
    c.mobs.length = 0;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r = 6 + (i % 5) * 6;
      const id = kinds[i % kinds.length]!;
      const def = MOB_DEFS[id]!;
      c.mobs.push({ ...proto, uid: `b${i}`, id, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, home: { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, bar: def.calm, barMax: def.calm, mode: 'idle', t: 0, target: null, k: { pk: `pk${Math.floor(i / 3)}`, pn: 3 } });
    }
    st.timeOfDay = 0.9; // night: the Murk is active too
    const e = env(g);
    const times: number[] = [];
    for (let k = 0; k < 600; k++) {
      // keep the population at 60 (calmed / gone ones are replaced in place)
      const t0 = performance.now();
      tickMobs(st, 0.05, e);
      times.push(performance.now() - t0);
      e.events.length = 0;
      if (c.mobs.length < 60) for (let i = c.mobs.length; i < 60; i++) c.mobs.push({ ...c.mobs[0]!, uid: `r${k}_${i}`, mode: 'idle', t: 0, target: null });
    }
    const sorted = times.slice(100).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    const p95 = sorted[Math.floor(sorted.length * 0.95)]!;
    console.log(`B1 K8 tickMobs, 60 mobs: median ${median.toFixed(3)} ms, p95 ${p95.toFixed(3)} ms`);
    expect(median).toBeLessThanOrEqual(1.5);
  });

  it('30-minute headless soak (3 players walking, ~6 day/night cycles): never above the cap, never empty all night, animals stay', async () => {
    const r = new RoomSim({ seed: 17, skyClock: LEGACY_SKY_CLOCK });
    const ids = ['ann', 'kid', 'max'];
    ids.forEach((id, i) => r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' }));
    const st = r.game.state;
    st.familyMode = true;
    const animals0 = st.animals.filter((a) => !a.dead).length;
    let maxMobs = 0;
    let nightMinutesWithMobs = 0;
    let nightMinutes = 0;
    let sum = 0;
    let samples = 0;
    let minAnimals = Infinity;
    const MIN = 60;
    for (let s = 0; s < 30 * 60; s++) {
      ids.forEach((id, i) => {
        const a = s * 0.05 + i * 2.1;
        r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) });
      });
      r.advance(1);
      r.takeEvents();
      const mobs = st.combat?.mobs ?? [];
      maxMobs = Math.max(maxMobs, mobs.length);
      sum += mobs.length;
      samples++;
      for (const m of mobs) expect(Number.isFinite(m.x) && Number.isFinite(m.z)).toBe(true);
      if (s % MIN === MIN - 1) {
        const night = st.timeOfDay < 0.22 || st.timeOfDay > 0.78;
        if (night) {
          nightMinutes++;
          if (mobs.length > 0) nightMinutesWithMobs++;
        }
        minAnimals = Math.min(minAnimals, st.animals.filter((a) => !a.dead).length);
        await new Promise((res) => setImmediate(res));
      }
    }
    console.log(`B1 K8 soak 30 min: max mobs ${maxMobs}, mean ${(sum / samples).toFixed(1)}, night minutes with mobs ${nightMinutesWithMobs}/${nightMinutes}, animals ${animals0} → min ${minAnimals}`);
    expect(maxMobs).toBeLessThanOrEqual(MAX_MOBS);
    expect(nightMinutes).toBeGreaterThan(0);
    expect(nightMinutesWithMobs / nightMinutes).toBeGreaterThanOrEqual(0.5);
    expect(minAnimals).toBeGreaterThanOrEqual(Math.floor(animals0 * 0.5));
  }, 600_000);
});
