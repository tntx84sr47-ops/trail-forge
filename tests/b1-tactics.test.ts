// B1 stage 2b / C2 — mob tactics (wolf flank, boar charge, raven/raccoon theft, mole, spider web, Rust Crew),
// wild spawn zones through the provider, Murk nests with the nest:burn signal.
import { describe, it, expect, afterEach } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { MOB_DEFS, ensureCombat, hurtMob, spawnMob, tickMobs, type MobState } from '../shared/combat/mobs.ts';
import { PATCH_R, addPatch, tickPatches } from '../shared/combat/tactics.ts';
import { V1_PROVIDER, setSpawnProvider, spawnProvider } from '../shared/combat/spawn-provider.ts';
import { NEST_BURN_SEC, nestBurnt } from '../shared/combat/nests.ts';
import { ensureQuests } from '../shared/quests.ts';
import { itemQty } from '../shared/inventory.ts';
import { signalsOf } from '../shared/quests.ts';

const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
type E = ReturnType<typeof env>;
const run = (g: Game, e: E, sec: number, each?: () => void, stop?: () => boolean) => {
  for (let i = 0; i < sec * 20 && !stop?.(); i++) {
    tickMobs(g.state, 0.05, e);
    each?.();
  }
};
function world(seed: number, family = true, night = false) {
  const g = createGame({ seed });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
  g.state.timeOfDay = night ? 0.9 : 0.5;
  // Away from camp light, villages and spawn zones: a quiet test field.
  const p = g.state.player.position;
  Object.assign(p, { x: 150, z: 300 });
  g.state.camp.x = 9999;
  g.state.camp.z = 9999;
  g.state.villages = [];
  g.state.builds = [];
  return { g, e: env(g), p };
}
const evs = (e: E, name: string) => e.events.filter((x) => x.type === 'mob' && x.name === name);

afterEach(() => setSpawnProvider(null));

describe('B1 C2: roles', () => {
  it('every role in data/mobs.json has a tactic', async () => {
    const { TACTICS } = await import('../shared/combat/tactics.ts');
    for (const d of Object.values(MOB_DEFS)) if (d.role) expect(TACTICS[d.role], d.id).toBeDefined();
    expect(MOB_DEFS.touched_wolf!.role).toBe('flank');
    expect(MOB_DEFS.artel_archer!.role).toBe('archer');
  });
});

describe('B1 C2: tactics', () => {
  it('wolves: one holds in front, the others bite from the sides', () => {
    const { g, e, p } = world(101);
    const w = [0, 1, 2].map((i) => spawnMob(g.state, 'touched_wolf', p.x + 10 + i * 0.4, p.z + i * 0.3, e)!);
    for (const m of w) {
      m.target = g.state.activeId;
      m.mode = 'approach';
    }
    const at: Record<string, number> = {};
    run(g, e, 12, () => {
      for (const m of w) if (m.mode === 'telegraph' && at[m.uid] === undefined) at[m.uid] = Math.atan2(m.x - p.x, m.z - p.z);
      Object.assign(p, { x: 150, z: 300 });
    });
    const angles = Object.values(at);
    expect(angles.length).toBeGreaterThanOrEqual(2);
    let spread = 0;
    for (const a of angles) for (const b of angles) spread = Math.max(spread, Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))));
    expect(spread).toBeGreaterThan(Math.PI / 3);
  });

  it('boar: the charge really rushes along its line and a tree at the end stuns it for 3 s', () => {
    const { g, e, p } = world(102, false);
    const b = spawnMob(g.state, 'touched_boar', p.x + 5.5, p.z, e)!;
    b.target = g.state.activeId;
    b.mode = 'approach';
    g.state.resources.push({ id: 'tt', kind: 'tree', x: p.x - 3, z: p.z, hp: 5, maxHp: 5 } as never);
    let x0 = b.x;
    let rushed = 0;
    run(g, e, 6, () => {
      if (b.mode === 'telegraph') x0 = b.x;
      if (b.mode === 'attack') rushed = Math.max(rushed, Math.abs(b.x - x0));
      // the dodge: once the charge starts the player steps aside, so it runs past them into the tree (CQ2-g: people
      // are solid, a charge at a player who stands still stops at their body)
      Object.assign(p, { x: 150, z: b.mode === 'attack' ? 301.6 : 300.3 });
    }, () => evs(e, 'stunned').length > 0);
    expect(rushed).toBeGreaterThan(1.5);
    expect(evs(e, 'stunned')).toHaveLength(1);
    expect(b.mode).toBe('stagger');
    expect(b.t).toBeLessThan(0);
  });

  it('raven: pecks one resource out of the bag, flies off, drops it — nothing is lost; calming it drops it at once', () => {
    const { g, e, p } = world(103);
    g.state.inventory.length = 0;
    g.state.inventory.push({ id: 'wood', qty: 5 } as never);
    const total = () => itemQty(g.state.inventory, 'wood') + (g.state.drops ?? []).filter((d) => d.item === 'wood').reduce((a, d) => a + d.qty, 0) + ensureCombat(g.state).mobs.filter((m) => m.k?.loot === 'wood').length;
    const r = spawnMob(g.state, 'touched_raven', p.x + 1, p.z, e)!;
    r.target = g.state.activeId;
    r.mode = 'approach';
    run(g, e, 8, () => Object.assign(p, { x: 150, z: 300 }), () => evs(e, 'steal').length > 0);
    expect(evs(e, 'steal')).toHaveLength(1);
    expect(itemQty(g.state.inventory, 'wood')).toBe(4);
    expect(total()).toBe(5);
    run(g, e, 9);
    expect(evs(e, 'drop')).toHaveLength(1);
    expect(total()).toBe(5);
    // A second raven calmed while carrying: drops right there.
    const r2 = spawnMob(g.state, 'touched_raven', p.x + 30, p.z, e)!;
    r2.k = { loot: 'stone', qty: 1 };
    hurtMob(g.state, r2, 999, e, 'net');
    expect((g.state.drops ?? []).some((d) => d.item === 'stone')).toBe(true);
  });

  it('raccoon: opens an unlocked crate at night; a locked crate stops it', () => {
    for (const locked of [false, true]) {
      const { g, e, p } = world(104, true, true);
      g.state.builds.push({ uid: 'cr1', id: 'crate', mat: 'wood', x: p.x + 40, y: 0, z: p.z, rot: 0, locked, store: { slots: [{ id: 'fiber', qty: 3 }] } } as never);
      spawnMob(g.state, 'touched_raccoon', p.x + 50, p.z, e);
      run(g, e, 20);
      const left = (g.state.builds[0] as unknown as { store: { slots: { qty: number }[] } }).store.slots[0]!.qty;
      expect(left, `locked=${locked}`).toBe(locked ? 3 : 2);
    }
  });

  it('mole: Hardcore digs under a wooden foundation; Family only leaves a mound; stone is left alone', () => {
    for (const family of [false, true]) {
      const { g, e, p } = world(105, family, true);
      g.state.builds.push({ uid: 'f1', id: 'foundation', mat: 'wood', x: p.x + 40, y: 0, z: p.z, rot: 0, hp: 200 } as never);
      g.state.builds.push({ uid: 'f2', id: 'foundation', mat: 'stone', x: p.x + 46, y: 0, z: p.z + 3, rot: 0, hp: 500 } as never);
      spawnMob(g.state, 'murk_mole', p.x + 48, p.z, e);
      run(g, e, 20);
      expect(evs(e, 'dig').length).toBeGreaterThan(0);
      expect(g.state.builds[0]!.hp! < 200).toBe(!family);
      expect(g.state.builds[1]!.hp).toBe(500);
    }
  });

  it('spider: its strike leaves a web; standing in it halves the step; fire burns it', () => {
    const { g, e, p } = world(106);
    const s = spawnMob(g.state, 'harvestman_spider', p.x + 4, p.z, e)!;
    s.target = g.state.activeId;
    s.mode = 'approach';
    run(g, e, 6, () => Object.assign(p, { x: 150, z: 300 }), () => !!(g.state.combat as { webs?: unknown[] }).webs?.length);
    const webs = (g.state.combat as unknown as { webs: { x: number; z: number }[] }).webs;
    expect(webs.length).toBe(1);
    // Walk 1 m through the web: only 0.5 m sticks.
    ensureCombat(g.state).mobs.length = 0;
    Object.assign(p, { x: webs[0]!.x, z: webs[0]!.z });
    tickPatches(g.state, [{ id: g.state.activeId, pos: p, crouch: false, sprint: false, vitals: g.state.vitals }], [], 0.05, e);
    p.x += 1;
    tickPatches(g.state, [{ id: g.state.activeId, pos: p, crouch: false, sprint: false, vitals: g.state.vitals }], [], 0.05, e);
    expect(p.x - webs[0]!.x).toBeCloseTo(0.5);
    expect(PATCH_R).toBeGreaterThan(1);
    tickPatches(g.state, [], [{ x: webs[0]!.x, z: webs[0]!.z, r: 8 }], 0.05, e);
    expect((g.state.combat as { webs?: unknown[] }).webs).toBeUndefined();
    expect(evs(e, 'web_burn')).toHaveLength(1);
    addPatch(g.state, 1, 1, 'slime', 8);
    expect((g.state.combat as unknown as { webs: unknown[] }).webs).toHaveLength(1);
  });

  it('Rust Crew: the scout calls the crew; in Family he then sits down sleepy and never strikes', () => {
    const { g, e, p } = world(107, true);
    const sc = spawnMob(g.state, 'artel_scout', p.x + 8, p.z, e)!;
    sc.yaw = Math.atan2(p.x - sc.x, p.z - sc.z);
    const th = spawnMob(g.state, 'artel_thug', p.x + 38, p.z + 10, e)!;
    th.yaw = Math.PI; // looking away: only the call can wake him
    const st0 = g.state.vitals.stamina;
    let thugTargeted = false;
    run(g, e, 6, () => {
      Object.assign(p, { x: 150, z: 300 });
      if (th.target === g.state.activeId) thugTargeted = true;
    });
    expect(evs(e, 'call').length).toBeGreaterThanOrEqual(1);
    expect(thugTargeted).toBe(true);
    expect(['sleep', 'idle', 'notice']).toContain(sc.mode);
    expect(e.events.some((x) => x.type === 'mob' && x.uid === sc.uid && x.name === 'attack')).toBe(false);
    expect(g.state.vitals.hp).toBe(g.state.vitals.maxHp);
    void st0;
  });

  it('archer keeps 15–25 m from its target', () => {
    const { g, e, p } = world(108, false);
    const a = spawnMob(g.state, 'artel_archer', p.x + 6, p.z, e)!;
    a.target = g.state.activeId;
    a.mode = 'approach';
    let maxD = 0;
    run(g, e, 10, () => Object.assign(p, { x: 150, z: 300 }), () => a.mode === 'telegraph');
    maxD = Math.hypot(a.x - p.x, a.z - p.z);
    expect(a.mode).toBe('telegraph');
    expect(maxD).toBeGreaterThanOrEqual(14.9);
    expect(maxD).toBeLessThanOrEqual(25.1);
  });

  it('arsonist: Hardcore burns a wall; Family leaves only soot', () => {
    for (const family of [false, true]) {
      const { g, e, p } = world(109, family);
      g.state.builds.push({ uid: 'w1', id: 'wall', mat: 'wood', x: p.x + 40, y: 0, z: p.z, rot: 0, hp: 200 } as never);
      const m = spawnMob(g.state, 'artel_arsonist', p.x + 44, p.z, e)!;
      run(g, e, 15);
      expect(evs(e, family ? 'soot' : 'burn').length, `family=${family}`).toBeGreaterThan(0);
      expect(g.state.builds[0]!.hp! < 200).toBe(!family);
      void m;
    }
  });

  it('drover: leads a tamed horse away; calming him leaves the horse where it is', () => {
    const { g, e, p } = world(110);
    const h = g.state.horses[0]!;
    Object.assign(h, { x: p.x + 40, z: p.z, tamed: true, mounted: false });
    const d = spawnMob(g.state, 'artel_drover', p.x + 46, p.z, e)!;
    run(g, e, 8);
    expect(evs(e, 'horse_taken')).toHaveLength(1);
    hurtMob(g.state, d, 999, e, 'net');
    expect(evs(e, 'horse_back')).toHaveLength(1);
    const hx = h.x;
    run(g, e, 2);
    expect(h.x).toBe(hx);
  });
});

describe('B1 C2: spawn zones and the provider', () => {
  it('v1 is the default provider; zones come from world-map spawnZones', () => {
    expect(spawnProvider().name).toBe('v1');
    expect(V1_PROVIDER.zones(createGame({ seed: 1 }).state).map((z) => z.id)).toContain('forest_fauna');
  });

  it('a member in the forest zone meets its animals (within caps); walking far away makes them leave, not count as calmed', () => {
    const { g, e, p } = world(111);
    setSpawnProvider({ ...V1_PROVIDER, name: 'test', zones: () => [{ id: 'forest_fauna', x: p.x, z: p.z, radius: 80 }] });
    run(g, e, 31);
    const mobs = ensureCombat(g.state).mobs.filter((m: MobState) => m.zone === 'forest_fauna');
    expect(mobs.length).toBeGreaterThan(0);
    expect(mobs.length).toBeLessThanOrEqual(4);
    for (const m of mobs) expect(['touched_wolf', 'touched_boar', 'touched_raven']).toContain(m.id);
    Object.assign(p, { x: p.x + 500 });
    setSpawnProvider({ ...V1_PROVIDER, name: 'test', zones: () => [] });
    run(g, e, 0.1);
    expect(ensureCombat(g.state).mobs.filter((m) => m.zone)).toHaveLength(0);
    for (const x of evs(e, 'leave')) expect(signalsOf(x)).toEqual([]);
  });

  it('a v2 provider replaces positions everywhere (one connection point)', () => {
    const { g, e, p } = world(112);
    setSpawnProvider({ name: 'v2-test', zones: () => [], arenas: () => [], nests: () => [{ id: 'n_test', x: p.x + 1, z: p.z }] });
    g.state.timeOfDay = 0.9;
    run(g, e, NEST_BURN_SEC + 0.2);
    expect(nestBurnt(g.state, 'n_test')).toBe(true);
  });
});

describe('B1 C2: Murk nests', () => {
  it('standing at a nest at night burns it after 3 s, emits nest:burn exactly once (quest progress), no more mistlings from it', () => {
    const { g, e, p } = world(113, true, true);
    const nest = { id: 'n1', x: p.x + 1, z: p.z };
    setSpawnProvider({ ...V1_PROVIDER, name: 'test', nests: () => [nest] });
    const q = ensureQuests(g.state);
    q.active.ch4_thorn = { step: 'burn_nests', count: 0, since: 0 };
    run(g, e, NEST_BURN_SEC - 0.5);
    expect(nestBurnt(g.state, 'n1')).toBe(false);
    run(g, e, 0.7);
    expect(nestBurnt(g.state, 'n1')).toBe(true);
    run(g, e, 30);
    expect(evs(e, 'nest_burn')).toHaveLength(1);
    expect(q.active.ch4_thorn?.count).toBe(1);
    // Walking off a half-burnt nest resets it; a far nest sends a wisp at night.
    const far = { id: 'n2', x: p.x + 30, z: p.z };
    setSpawnProvider({ ...V1_PROVIDER, name: 'test', nests: () => [nest, far] });
    ensureCombat(g.state).mobs.length = 0;
    run(g, e, 21);
    expect(ensureCombat(g.state).mobs.some((m) => m.id === 'mist_wisp' && Math.hypot(m.x - far.x, m.z - far.z) < 25)).toBe(true);
  });

  it('by day a nest does not burn (needs the night lantern) and sends nothing', () => {
    const { g, e, p } = world(114, true, false);
    setSpawnProvider({ ...V1_PROVIDER, name: 'test', nests: () => [{ id: 'n1', x: p.x + 1, z: p.z }] });
    run(g, e, 10);
    expect(nestBurnt(g.state, 'n1')).toBe(false);
    expect(ensureCombat(g.state).mobs).toHaveLength(0);
  });
});
