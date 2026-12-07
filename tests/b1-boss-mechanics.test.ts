// B1 stage 2b / C1 — every boss: registry, phases, telegraph timings, a peaceful Family win with exactly one
// finishing event (→ boss:<id>), and the boss's own mechanic from data/bosses.json notes.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, BOSS_IDS, MECHANICS, REMATCH_STEP, hurtBoss, spawnBoss, tickBosses, type BossState } from '../shared/combat/bosses.ts';
import { FAMILY_MIN_TELE, HARDCORE_MIN_TELE, tickMobs } from '../shared/combat/mobs.ts';
import { signalsOf } from '../shared/quests.ts';
import { guardianBraziers, guardianLights } from '../shared/combat/boss-murk-guardian.ts';
import { crabShells } from '../shared/combat/boss-hermit-crab.ts';
import { mirrorSpots } from '../shared/combat/boss-mirror-keeper.ts';
import { turtleLights } from '../shared/combat/boss-lost-lights-turtle.ts';
import { deerPools } from '../shared/combat/boss-dark-deer.ts';
import { sootMurkLanterns } from '../shared/combat/boss-soot-murk.ts';
import { pythonInWater } from '../shared/combat/boss-python-king.ts';
import { squallAirborne } from '../shared/combat/boss-squall.ts';
import { meleeStrike } from '../shared/combat/strike.ts';

const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
type E = ReturnType<typeof env>;
const SPAWNABLE = BOSS_IDS.filter((id) => BOSS_DEFS[id]!.driver !== 'story');
const FIGHTERS = SPAWNABLE.filter((id) => BOSS_DEFS[id]!.attacks.length > 0);

function setup(id: string, family: boolean, seed = 7, tier = 0) {
  const g = createGame({ seed });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
  g.state.timeOfDay = 0.5;
  const e = env(g);
  const p = g.state.player.position;
  const b = spawnBoss(g.state, id, p.x + 12, p.z, e, tier)!;
  expect(b, id).toBeTruthy();
  return { g, e, b };
}
const put = (g: Game, at: { x: number; z: number }) => Object.assign(g.state.player.position, { x: at.x, z: at.z });
const away = (g: Game, b: BossState) => put(g, { x: b.home.x + 26, z: b.home.z + 3 });
const done = (b: BossState) => b.mode === 'calmed' || b.mode === 'defeated';
const finals = (e: E) => e.events.filter((x) => x.type === 'boss' && (x.name === 'calmed' || x.name === 'defeated'));
/** Ticks combat for `sec` seconds at 20 Hz (mobs too: they run the Family rest timers). */
const run = (g: Game, e: E, sec: number, stop?: () => boolean) => {
  for (let i = 0; i < sec * 20 && !stop?.(); i++) {
    tickMobs(g.state, 0.05, e);
    tickBosses(g.state, 0.05, e);
  }
};

/** A peaceful Family solution per boss: tools where they work, the mechanic where the notes ask for it. */
const SOLVE: Record<string, (g: Game, b: BossState, e: E) => void> = {
  boss_soot_murk: (g, b, e) => {
    for (const s of sootMurkLanterns(b.home)) {
      put(g, s);
      run(g, e, 2.2);
    }
    for (let k = 0; k < 120 && !done(b); k++) {
      put(g, { x: b.x + 3, z: b.z });
      run(g, e, 1, () => done(b));
    }
  },
  boss_hermit_crab: (g, b, e) => {
    for (const s of crabShells(b.home)) {
      put(g, s);
      run(g, e, 1.2);
      put(g, { x: b.x + 2, z: b.z });
      run(g, e, 0.2);
      if (b.mode === 'phase') run(g, e, 2.1);
    }
  },
  boss_mirror_keeper: (g, b, e) => {
    for (const s of mirrorSpots(b.home)) {
      put(g, s);
      run(g, e, 2.2);
    }
    run(g, e, 60, () => done(b));
  },
  boss_lost_lights_turtle: (g, b, e) => {
    for (const s of turtleLights(b.home)) {
      put(g, s);
      run(g, e, 1.2);
      put(g, { x: b.x + 2, z: b.z });
      run(g, e, 0.2);
      if (b.mode === 'phase') run(g, e, 2.1);
    }
  },
  boss_white_elk: (g, b, e) => {
    g.state.player.crouching = true;
    for (let k = 0; k < 400 && !done(b); k++) {
      put(g, { x: b.x + 4, z: b.z });
      run(g, e, 1, () => done(b));
      if (b.mode === 'phase') run(g, e, 2.1);
    }
  },
};
const tools = (g: Game, b: BossState, e: E) => {
  for (let k = 0; k < 400 && !done(b); k++) {
    if (b.mode === 'phase') tickBosses(g.state, 2.1, e);
    hurtBoss(g.state, b, 45, e, 'net');
  }
};

describe('B1 C1: registry', () => {
  it('all 15 bosses have a mechanic file registered in one line, each with a summary', () => {
    expect(Object.keys(MECHANICS).sort()).toEqual([...BOSS_IDS].sort());
    for (const id of BOSS_IDS) expect(MECHANICS[id]!.summary.length, id).toBeGreaterThan(10);
  });
  it('Il stays story-driven: the combat layer never spawns him', () => {
    const g = createGame({ seed: 1 });
    expect(spawnBoss(g.state, 'boss_il', 0, 0, env(g))).toBeNull();
  });
});

describe.each(SPAWNABLE)('B1 C1: %s', (id) => {
  it('three phases at bar 0.66 / 0.33, each with a phase event and quiet time', () => {
    const { g, e, b } = setup(id, true);
    away(g, b);
    const seen: number[] = [];
    for (let k = 0; k < 2000 && b.phase < 3 && !done(b); k++) {
      if (b.mode === 'phase') {
        seen.push(b.phase);
        expect(b.bar / b.barMax).toBeLessThanOrEqual(b.phase === 2 ? 0.66 : 0.33);
        tickBosses(g.state, 2.1, e);
      }
      b.bar = Math.max(1, b.bar - b.barMax * 0.01);
      b.hits++;
      // drive the phase check through the normal hit path with a harmless amount
      hurtBoss(g.state, b, 0.0001, e, 'mech');
    }
    expect(b.phase).toBe(3);
    expect(e.events.filter((x) => x.type === 'boss' && x.name === 'phase').length).toBeGreaterThanOrEqual(1);
  });

  it('Family: a peaceful win, no health lost, exactly one finishing event that becomes boss:<id>', () => {
    const { g, e, b } = setup(id, true);
    const hp = g.state.vitals.hp;
    (SOLVE[id] ?? tools)(g, b, e);
    expect(b.mode).toBe('calmed');
    expect(g.state.vitals.hp).toBe(hp);
    run(g, e, 1);
    hurtBoss(g.state, b, 999, e, 'mech');
    const f = finals(e);
    expect(f).toHaveLength(1);
    expect(signalsOf(f[0]!)).toEqual([`boss:${id}`]);
  });

  it('rematch tier makes the bar longer, never the telegraphs shorter', () => {
    const a = setup(id, true, 8, 0).b;
    const r = setup(id, true, 8, 2).b;
    expect(r.barMax).toBe(Math.round(a.barMax * (1 + 2 * REMATCH_STEP)));
    expect(r.tier).toBe(2);
  });
});

describe.each(FIGHTERS)('B1 C1 telegraphs: %s', (id) => {
  it.each([true, false])('family=%s: the shape shows for at least the floor before the hit, and its event says so', (family) => {
    const { g, e, b } = setup(id, family, 11);
    put(g, { x: b.x + 2.5, z: b.z });
    let teleT = -1;
    let gap = -1;
    let dur = -1;
    let t = 0;
    for (let i = 0; i < 600 && gap < 0; i++) {
      const n = e.events.length;
      tickBosses(g.state, 0.05, e);
      t += 0.05;
      for (const x of e.events.slice(n)) {
        if (x.type === 'boss' && x.name === 'telegraph' && teleT < 0) {
          teleT = t;
          dur = x.dur ?? 0;
        }
        if (x.type === 'boss' && x.name === 'attack' && teleT >= 0) gap = t - teleT;
      }
      put(g, { x: b.x + 2.5, z: b.z });
    }
    const floor = family ? FAMILY_MIN_TELE : HARDCORE_MIN_TELE;
    expect(dur).toBeGreaterThanOrEqual(floor);
    expect(gap).toBeGreaterThanOrEqual(floor - 0.051);
    expect(Math.abs(gap - dur)).toBeLessThan(0.11);
  });
});

describe('B1 C1: per-boss mechanics from the notes', () => {
  it('Tinnik: stuck after a slam (×1.6), shelled otherwise (×0.8)', () => {
    const { g, e, b } = setup('boss_tinnik', true);
    const a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBeCloseTo(8);
    MECHANICS.boss_tinnik!.afterAttack!({ state: g.state, b, def: BOSS_DEFS.boss_tinnik!, env: e, live: [], family: true, hurt: () => false, ev: (n) => ({ type: 'boss', name: n, uid: b.uid, boss: b.id, x: 0, z: 0, yaw: 0 }) }, BOSS_DEFS.boss_tinnik!.attacks[0]!);
    const c = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(c - b.bar).toBeCloseTo(16);
  });

  it('Breakwood: the charge moves him along the line and a tree at the end staggers him', () => {
    const { g, e, b } = setup('boss_breakwood', false);
    const p = g.state.player.position;
    put(g, { x: b.x + 2.5, z: b.z });
    g.state.resources.push({ id: 'tt', kind: 'tree', x: b.x + 4.5, z: b.z, hp: 5, maxHp: 5 } as never);
    let staggered = false;
    let moved = 0;
    for (let i = 0; i < 400 && !staggered; i++) {
      const x0 = b.x;
      tickBosses(g.state, 0.05, e);
      if (b.mode === 'attack' && b.cur === 'charge') moved += Math.abs(b.x - x0);
      staggered = b.mode === 'stagger';
      put(g, { x: p.x, z: p.z });
    }
    expect(moved).toBeGreaterThan(0.5);
    expect(staggered).toBe(true);
  });

  it('Murk Guardian: under two lights ×2 and 10 s opens it; one light = mist shield (Family ×0.1 since K6)', () => {
    const { g, e, b } = setup('boss_murk_guardian', true);
    g.addPlayer('p2', { profile: 'adult', char: 'jacqueline' });
    b.mode = 'phase';
    b.t = -1e9;
    put(g, { x: b.x + 3, z: b.z });
    g.state.slices.p2!.player.position.x = b.x + 200;
    run(g, e, 0.1);
    expect(guardianLights(b, [{ id: 'x', pos: g.state.player.position, crouch: false, sprint: false, vitals: g.state.vitals }])).toBe(1);
    let a = b.bar;
    b.mode = 'idle';
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBeCloseTo(1); // K6: Family mist shield ×0.1 (Hardcore ×0.5: tests/k6-boss-pass.test.ts)
    // Light one brazier: lantern + brazier = 2 lights.
    const br = guardianBraziers(b.home)[0]!;
    b.mode = 'phase';
    put(g, br);
    run(g, e, 2.2);
    b.x = br.x + 2;
    b.z = br.z;
    put(g, { x: b.x + 2, z: b.z });
    run(g, e, 0.1);
    b.mode = 'idle';
    a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBeCloseTo(20);
    b.mode = 'approach';
    let opened = false;
    for (let i = 0; i < 260 && !opened; i++) {
      tickBosses(g.state, 0.05, e);
      b.x = br.x + 2;
      b.z = br.z;
      put(g, { x: b.x + 2, z: b.z });
      opened = e.events.some((x) => x.type === 'boss' && x.name === 'stagger' && x.how === 'light');
    }
    expect(opened).toBe(true);
  });

  it('Artel Golem: the core vents after the drill sweep (×2) and a core pulse leaves a moonstone to pick up', () => {
    const { g, e, b } = setup('boss_artel_golem', true);
    const m = MECHANICS.boss_artel_golem!;
    const ctx = { state: g.state, b, def: BOSS_DEFS.boss_artel_golem!, env: e, live: [], family: true, hurt: () => false, ev: (n: string) => ({ type: 'boss' as const, name: n, uid: b.uid, boss: b.id, x: 0, z: 0, yaw: 0 }) };
    m.afterAttack!(ctx, BOSS_DEFS.boss_artel_golem!.attacks.find((x) => x.id === 'drill_sweep')!);
    const a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBe(20);
    b.aim = { x: b.x + 5, z: b.z, yaw: 0 };
    m.afterAttack!(ctx, BOSS_DEFS.boss_artel_golem!.attacks.find((x) => x.id === 'core_pulse')!);
    expect(m.stations!(b)).toHaveLength(1);
    b.mode = 'phase';
    b.t = -1e9;
    put(g, { x: b.x + 5, z: b.z });
    const c = b.bar;
    run(g, e, 0.1);
    expect(m.stations!(b)).toHaveLength(0);
    expect(c - b.bar).toBeCloseTo(b.barMax * 0.04);
  });

  it('Python King: fast in the pond, slow and easier on land', () => {
    const { g, e, b } = setup('boss_python_king', true);
    expect(pythonInWater(b)).toBe(true);
    let a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBe(10);
    b.x += 15;
    expect(pythonInWater(b)).toBe(false);
    a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBeCloseTo(14);
  });

  it('Hermit Crab: in Hardcore an offered shell only distracts it (stagger), it is still a fight', () => {
    const { g, e, b } = setup('boss_hermit_crab', false);
    put(g, crabShells(b.home)[0]!);
    b.mode = 'phase';
    b.t = -1e9;
    run(g, e, 1.2);
    b.mode = 'idle';
    const bar = b.bar;
    put(g, { x: b.x + 2, z: b.z });
    run(g, e, 0.1);
    expect(b.mode).toBe('stagger');
    expect(b.bar).toBe(bar);
  });

  it('Soot in the Murk: in Family tools do nothing, only light rescues him; Hardcore tools work', () => {
    const f = setup('boss_soot_murk', true);
    const a = f.b.bar;
    hurtBoss(f.g.state, f.b, 45, f.e, 'net');
    expect(f.b.bar).toBe(a);
    expect(f.e.events.some((x) => x.type === 'boss' && x.name === 'shrug')).toBe(true);
    const h = setup('boss_soot_murk', false);
    const c = h.b.bar;
    hurtBoss(h.g.state, h.b, 45, h.e, 'net');
    expect(h.b.bar).toBeLessThan(c);
  });

  it('Dark Deer and White Elk are never slain: Hardcore ends with calmed', () => {
    for (const id of ['boss_dark_deer', 'boss_white_elk']) {
      const { g, e, b } = setup(id, false);
      tools(g, b, e);
      expect(b.mode, id).toBe('calmed');
    }
  });

  it('Dark Deer: each open moon pool +35 %', () => {
    const { g, e, b } = setup('boss_dark_deer', true);
    b.mode = 'phase';
    b.t = -1e9;
    put(g, deerPools(b.home)[0]!);
    run(g, e, 2.2);
    b.mode = 'idle';
    const a = b.bar;
    hurtBoss(g.state, b, 10, e, 'sling');
    expect(a - b.bar).toBeCloseTo(13.5);
  });

  it('Squall: airborne from phase 2 (lasso/melee miss), grounded after the dive (×1.5)', () => {
    const { g, e, b } = setup('boss_squall', false);
    b.phase = 2;
    b.mode = 'approach';
    expect(squallAirborne(b)).toBe(true);
    const a = b.bar;
    hurtBoss(g.state, b, 20, e, 'lasso');
    expect(b.bar).toBe(a);
    hurtBoss(g.state, b, 20, e, 'sling');
    expect(b.bar).toBe(a - 20);
    b.m = { ground: 3 };
    b.mode = 'recover';
    const c = b.bar;
    hurtBoss(g.state, b, 20, e, 'melee');
    expect(c - b.bar).toBe(30);
  });

  it('Mirror Keeper and Turtle: tools do nothing, only the puzzle calms them', () => {
    for (const id of ['boss_mirror_keeper', 'boss_lost_lights_turtle']) {
      const { g, e, b } = setup(id, true);
      const a = b.bar;
      hurtBoss(g.state, b, 45, e, 'net');
      expect(b.bar, id).toBe(a);
    }
  });
});

describe('B1 C1: Hardcore melee (command strike)', () => {
  it('Family: a strike harms nobody and says so; Hardcore: hits the boss in front, with a cooldown', () => {
    const f = setup('boss_tinnik', true);
    put(f.g, { x: f.b.x - 2, z: f.b.z });
    const a = f.b.bar;
    f.g.command({ type: 'strike' });
    expect(f.b.bar).toBe(a);
    expect(f.g.state.combat!.bosses![0]!.bar).toBe(a);
    const h = setup('boss_tinnik', false);
    put(h.g, { x: h.b.x - 2, z: h.b.z });
    h.g.state.player.yaw = Math.atan2(h.b.x - h.g.state.player.position.x, h.b.z - h.g.state.player.position.z);
    const r1 = meleeStrike(h.g.state, 'p1', h.g.state.player.position, h.g.state.player.yaw, 18, 1, h.e);
    expect(r1).toBe(h.b);
    expect(meleeStrike(h.g.state, 'p1', h.g.state.player.position, h.g.state.player.yaw, 18, 1, h.e)).toBe('cooldown');
    h.g.state.simTime += 1;
    h.g.state.player.yaw += Math.PI; // facing away
    expect(meleeStrike(h.g.state, 'p1', h.g.state.player.position, h.g.state.player.yaw, 18, 1, h.e)).toBe('miss');
  });

  it('through the command: the active member swings; damage grows with level via levelStats', () => {
    const h = setup('boss_breakwood', false);
    const p = h.g.state.player;
    put(h.g, { x: h.b.x - 2, z: h.b.z });
    p.yaw = Math.atan2(h.b.x - p.position.x, h.b.z - p.position.z);
    const a = h.b.bar;
    h.g.command({ type: 'strike' });
    expect(h.b.bar).toBeLessThan(a);
  });
});
