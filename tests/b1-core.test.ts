import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game } from '../shared/types.ts';
import {
  MOB_DEFS,
  MOB_IDS,
  FAMILY_MIN_TELE,
  HARDCORE_MIN_TELE,
  REST_SECONDS,
  MAX_MOBS,
  ensureCombat,
  lightAt,
  spawnMob,
  teleSeconds,
  hitMobAt,
  tickMobs,
} from '../shared/combat/mobs.ts';
import { hashJson } from '../shared/multi.ts';
import art from '../data/art-manifest/mobs.json';

const TICK = 0.05;
const run = (g: Game, sec: number, each?: () => void) => {
  for (let t = 0; t < sec; t += TICK) {
    g.tick(TICK);
    each?.();
  }
};
const night = (g: Game) => {
  g.state.timeOfDay = 0.9;
};
/** A dark spot far from the camp, villages and lanterns, and put the player there. */
const goDark = (g: Game) => {
  night(g);
  const c = g.state.camp;
  for (let r = 60; r < 600; r += 20)
    for (let a = 0; a < 16; a++) {
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) ok = lightAt(g.state, x + Math.cos(k) * 45, z + Math.sin(k) * 45, undefined, false) === 0;
      if (ok && lightAt(g.state, x + 8, z, undefined, false) === 0) {
        const p = g.state.player.position;
        p.x = x;
        p.z = z;
        p.y = g.heightAt(x, z) + 1;
        g.state.player.velocity = { x: 0, y: 0, z: 0 };
        g.state.walkTarget = null;
        return { x, z };
      }
    }
  throw new Error('no dark spot');
};
const env = (g: Game) => ({ events: [] as never[], heightAt: g.heightAt });

describe('B1 stage 1: data', () => {
  it('22 mobs, the same ids as the art manifest, telegraph floors respected', () => {
    expect(MOB_IDS.length).toBe(22);
    expect(new Set(MOB_IDS)).toEqual(new Set((art as { mobs: { id: string }[] }).mobs.map((m) => m.id)));
    const g = createGame({ seed: 3 });
    for (const id of MOB_IDS) {
      g.state.familyMode = true;
      g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
      expect(teleSeconds(g.state, MOB_DEFS[id]!)).toBeGreaterThanOrEqual(FAMILY_MIN_TELE);
      g.state.familyMode = false;
      g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
      expect(teleSeconds(g.state, MOB_DEFS[id]!)).toBeGreaterThanOrEqual(HARDCORE_MIN_TELE);
    }
  });
});

describe('B1 stage 1: night, light and the Murk', () => {
  it('mistlings spawn at night in the dark near the player, never in light, within caps', () => {
    const g = createGame({ seed: 11 });
    const at = goDark(g);
    let maxCount = 0;
    run(g, 60, () => {
      night(g);
      maxCount = Math.max(maxCount, g.state.combat?.mobs.length ?? 0);
    });
    const c = ensureCombat(g.state);
    expect(maxCount).toBeGreaterThan(0);
    expect(maxCount).toBeLessThanOrEqual(MAX_MOBS);
    for (const m of c.mobs) expect(Math.hypot(m.home.x - at.x, m.home.z - at.z)).toBeGreaterThan(20);
  });

  it('a mistling next to a campfire dissolves; sunrise dissolves the rest', () => {
    const g = createGame({ seed: 12 });
    g.state.parental.hardcoreUnlocked = true; // K7: Hardcore (health bar 30) — before K7 the Classic default meant Hardcore
    goDark(g);
    const c = g.state.camp;
    const m = spawnMob(g.state, 'mist_wisp', c.x + 2, c.z + 1, env(g))!;
    run(g, 3, () => night(g));
    expect(g.state.combat!.mobs.find((x) => x.uid === m.uid)).toBeUndefined();
    const p = g.state.player.position;
    for (let i = 0; i < 3; i++) spawnMob(g.state, 'mist_wisp', p.x + 30 + i, p.z + 30, env(g));
    g.state.timeOfDay = 0.4;
    run(g, 6, () => (g.state.timeOfDay = 0.4));
    expect(g.state.combat!.mobs.filter((x) => x.id === 'mist_wisp').length).toBe(0);
  });
});

describe('B1 stage 1: Family — nobody gets hurt', () => {
  it('telegraph lasts >= 1.2 s, the hit takes stamina, never health; no stamina = rest 10 s and mobs ignore you', () => {
    const g = createGame({ seed: 13 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const p = goDark(g);
    Object.assign(g.state.companions.jacqueline, { mode: 'wait', x: p.x - 15, z: p.z - 15 }); // K9: no help from Jacqueline here
    const hp0 = g.state.vitals.hp;
    const m = spawnMob(g.state, 'shadow_leaper', p.x + 3, p.z, env(g))!;
    m.yaw = -Math.PI / 2;
    let teleStart = -1;
    let teleEnd = -1;
    let t = 0;
    let rested = false;
    run(g, 40, () => {
      night(g);
      t += TICK;
      const mm = g.state.combat!.mobs.find((x) => x.uid === m.uid);
      if (mm?.mode === 'telegraph' && teleStart < 0) teleStart = t;
      if (mm?.mode === 'attack' && teleEnd < 0) teleEnd = t;
      if (g.state.combat!.rest[g.state.activeId]) rested = true;
      expect(g.state.vitals.hp).toBe(hp0);
    });
    expect(teleStart).toBeGreaterThan(0);
    expect(teleEnd - teleStart).toBeGreaterThanOrEqual(FAMILY_MIN_TELE - 0.06);
    expect(rested).toBe(true);
    expect(REST_SECONDS).toBe(10);
  });

  it('a net calms a mistling until it dissolves; a lasso staggers a touched wolf', () => {
    const g = createGame({ seed: 14 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const p = goDark(g);
    const e = env(g);
    const w = spawnMob(g.state, 'mist_wisp', p.x + 10, p.z, e)!;
    hitMobAt(g.state, w.x, w.y + 0.6, w.z, 'net', e);
    expect(w.mode === 'stagger' || w.mode === 'dissolve').toBe(true);
    for (let i = 0; i < 3 && w.mode !== 'dissolve'; i++) hitMobAt(g.state, w.x, w.y + 0.6, w.z, 'net', e);
    expect(w.mode).toBe('dissolve');
    const wolf = spawnMob(g.state, 'touched_wolf', p.x - 10, p.z, e)!;
    hitMobAt(g.state, wolf.x, wolf.y + 0.6, wolf.z, 'lasso', e, 3);
    expect(wolf.mode).toBe('stagger');
    while (wolf.mode !== 'calmed') hitMobAt(g.state, wolf.x, wolf.y + 0.6, wolf.z, 'lasso', e, 3);
    expect(wolf.mode).toBe('calmed');
  });
});

describe('B1 stage 1: Hardcore', () => {
  it('a hit takes health; at zero the player is knocked out and wakes with 30 %', () => {
    const g = createGame({ seed: 15 });
    g.state.familyMode = false;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const p = goDark(g);
    g.state.vitals.hp = 5;
    const m = spawnMob(g.state, 'touched_boar', p.x + 2, p.z, env(g))!;
    m.yaw = -Math.PI / 2;
    run(g, 8, () => night(g));
    // Knocked out: health back to >= 30 %, carried away from the fight.
    expect(g.state.vitals.hp).toBeGreaterThanOrEqual(g.state.vitals.maxHp * 0.3 - 1e-6);
    expect(Math.hypot(g.state.player.position.x - p.x, g.state.player.position.z - p.z)).toBeGreaterThan(20);
  });
});

describe('B1 stage 1: determinism', () => {
  it('the same seed and inputs give the same mobs', () => {
    const a = createGame({ seed: 21 });
    const b = createGame({ seed: 21 });
    goDark(a);
    goDark(b);
    run(a, 40, () => night(a));
    run(b, 40, () => night(b));
    expect(hashJson(a.state.combat as never)).toBe(hashJson(b.state.combat as never));
  });

  it('tickMobs on an empty world does nothing harmful', () => {
    const g = createGame({ seed: 22 });
    tickMobs(g.state, 0.05, env(g));
    expect(g.state.combat!.mobs).toEqual([]);
  });
});
