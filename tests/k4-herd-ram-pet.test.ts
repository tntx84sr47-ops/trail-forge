/* COMBAT K4 — boar ram stagger, the pet as a solid body, herd separation, separation stats. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { AnimalState, GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, tickMobs } from '../shared/combat/mobs.ts';
import { RAM_STAGGER } from '../shared/combat/tactics.ts';
import { PET_R, sepStats } from '../shared/combat/separation.ts';
import { ANIMAL_R, herdStats, separateHerd } from '../shared/combat/herd-separation.ts';
import { cueOf } from '../client/src/combat/behaviour-cues.ts';

const deer = (id: string, x: number, z: number, kind = 'deer'): AnimalState => ({ id, kind, x, y: 0, z, yaw: 0, anim: 'idle', fear: 0 });

describe('K4 herd separation (deer)', () => {
  it('a herd spawned on one spot spreads to body distance within a second, never more than 0.4 m per tick', () => {
    const herd = [deer('a', 0, 0), deer('b', 0, 0), deer('c', 0.1, 0), deer('d', 0, 0.1)];
    let maxStep = 0;
    for (let t = 0; t < 20; t++) {
      const before = herd.map((a) => ({ x: a.x, z: a.z }));
      separateHerd(herd, 0.05);
      herd.forEach((a, i) => (maxStep = Math.max(maxStep, Math.hypot(a.x - before[i]!.x, a.z - before[i]!.z))));
    }
    expect(maxStep).toBeLessThanOrEqual(0.4 + 1e-9);
    for (let i = 0; i < herd.length; i++)
      for (let j = i + 1; j < herd.length; j++) expect(Math.hypot(herd[i]!.x - herd[j]!.x, herd[i]!.z - herd[j]!.z)).toBeGreaterThan(2 * ANIMAL_R.deer! - 0.02);
  });

  it('birds, fish and the dead have no body; apart animals are untouched; deterministic', () => {
    const list = [deer('bird', 0, 0, 'heron'), deer('fish', 0, 0, 'fish'), deer('x', 0, 0), deer('dead', 0, 0)];
    list[3]!.dead = true;
    const far = [deer('p', 0, 0), deer('q', 5, 5)];
    separateHerd(list, 0.05);
    separateHerd(far, 0.05);
    expect(list.map((a) => [a.x, a.z])).toEqual([[0, 0], [0, 0], [0, 0], [0, 0]]);
    expect(far.map((a) => [a.x, a.z])).toEqual([[0, 0], [5, 5]]);
    const run = () => {
      const h = [deer('a', 0, 0), deer('b', 0.2, 0.1), deer('c', -0.1, 0.3, 'elk')];
      for (let t = 0; t < 10; t++) separateHerd(h, 0.05, () => 1);
      return JSON.stringify(h);
    };
    expect(run()).toBe(run());
    const n = herdStats.pairs;
    separateHerd([deer('a', 0, 0), deer('b', 0.1, 0)], 0.05);
    expect(herdStats.pairs).toBe(n + 1);
  });
});

describe('K4 boar ram and the solid pet', () => {
  /** A boar winding up at a member 2 m ahead in Hardcore; the member stands still or steps aside at the strike. */
  function ram(stepAside: boolean) {
    const g = createGame({ seed: 7 });
    const st = g.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.95; // night: no daylight watching
    st.resources = [];
    st.pet.x = st.player.position.x + 50; // the pet far away
    const c = ensureCombat(st);
    c.mobs = [];
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const p = st.player.position;
    const b = spawnMob(st, 'touched_boar', p.x, p.z + 2.2, env)!;
    let rammed = false;
    let staggerT = 0;
    for (let t = 0; t < 8 && !rammed; t += 0.05) {
      if (stepAside && b.mode === 'attack') p.x += 3;
      tickMobs(st, 0.05, env);
      if (env.events.some((e) => e.type === 'mob' && e.name === 'rammed')) {
        rammed = true;
        staggerT = b.t;
      }
      env.events.length = 0;
    }
    return { rammed, b, staggerT, dist: Math.hypot(b.x - p.x, b.z - p.z) };
  }

  it('a boar that rams a member standing their ground stops at the body and reels 1 s; one who steps aside is not rammed', () => {
    const still = ram(false);
    expect(still.rammed).toBe(true);
    expect(still.b.mode).toBe('stagger');
    expect(1.6 - still.staggerT).toBeCloseTo(RAM_STAGGER, 6);
    expect(still.dist).toBeGreaterThan(0.6); // stopped at the body, not inside it
    expect(ram(true).rammed).toBe(false);
  });

  it('the banner says so in RU and EN (text only, no new sound)', () => {
    const e = { type: 'mob', name: 'rammed', uid: 'u', mob: 'touched_boar', x: 0, z: 0, yaw: 0 } as GameEvent;
    expect(cueOf(e, 'me')).toBe('rammed');
    expect(cueOf({ ...e, name: 'stunned' } as GameEvent, 'me')).toBe('stunned');
    expect(cueOf({ ...e, mob: 'touched_wolf' } as GameEvent, 'me')).toBe(null);
  });

  it('Luna is solid: a wolf placed on her is pushed out to the two bodies; she never moves; stats count it', () => {
    const g = createGame({ seed: 9 });
    const st = g.state;
    st.resources = [];
    const c = ensureCombat(st);
    c.mobs = [];
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    st.pet.x = st.player.position.x + 20;
    st.pet.z = st.player.position.z;
    const pet = { x: st.pet.x, z: st.pet.z };
    const w = spawnMob(st, 'touched_wolf', pet.x + 0.05, pet.z, env)!;
    w.mode = 'sleep' as never; // keep it from walking
    const n = sepStats.people;
    tickMobs(st, 0.05, env);
    expect(Math.hypot(w.x - pet.x, w.z - pet.z)).toBeGreaterThanOrEqual(PET_R + 0.3);
    expect({ x: st.pet.x, z: st.pet.z }).toEqual(pet);
    expect(sepStats.people).toBeGreaterThan(n);
    expect(sepStats.ticks).toBeGreaterThan(0);
  });
});
