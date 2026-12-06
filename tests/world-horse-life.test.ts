/**
 * WORLD WQ3 H1a — unique horses (shared/world/horse-life.ts): an identity is a pure function of seed + horse id, the
 * three archetypes all occur and stay in their ranges, the live game gives every horse one, owns tamed horses, groups
 * wild ones into herds, lets an owned horse's care run down outside a stable (never below 0, never lost) and keeps it
 * all through save/load without a reroll.
 */
import { describe, expect, it } from 'vitest';
import {
  ARCHETYPES,
  HORSE_LIFE,
  HORSE_NAMES,
  horseAgeYears,
  horseMassKg,
  horseName,
  horseNeeds,
  horseStage,
  rollIdentity,
  sanitizeHorseLife,
} from '../shared/world/horse-life.ts';

describe('WQ3 H1a horse identities', () => {
  it('is deterministic per seed + id and differs between horses', () => {
    expect(rollIdentity(42, 'h2')).toEqual(rollIdentity(42, 'h2'));
    expect(rollIdentity(42, 'h2')).not.toEqual(rollIdentity(42, 'h3'));
    expect(rollIdentity(42, 'h2')).not.toEqual(rollIdentity(43, 'h2'));
  });

  it('all three archetypes occur, each within its own height, build and coat range', () => {
    const seen = new Set<string>();
    const sexes = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const id = rollIdentity(7, `w${i}`, 100);
      const a = ARCHETYPES[id.arch];
      seen.add(id.arch);
      sexes.add(id.sex);
      expect(id.height).toBeGreaterThanOrEqual(a.height[0] - 0.005);
      expect(id.height).toBeLessThanOrEqual(a.height[1] + 0.005);
      expect(id.build).toBeGreaterThanOrEqual(a.build[0] - 0.005);
      expect(id.build).toBeLessThanOrEqual(a.build[1] + 0.005);
      expect(a.coats).toContain(id.coat);
      const years = (100 - id.born) / HORSE_LIFE.daysPerYear;
      expect(years).toBeGreaterThanOrEqual(HORSE_LIFE.wildAge[0] - 0.1);
      expect(years).toBeLessThanOrEqual(HORSE_LIFE.wildAge[1] + 0.1);
      expect(horseName(id, 'ru').length).toBeGreaterThan(0);
      expect(id.name).toBeLessThan(HORSE_NAMES.length);
    }
    expect([...seen].sort()).toEqual(['marsh', 'ridge', 'trail']);
    expect([...sexes].sort()).toEqual(['mare', 'stallion']);
    expect(Object.keys(ARCHETYPES).length).toBe(3);
  });

  it('archetypes read differently: marsh horses heavier than trail ponies, ridge runners leaner', () => {
    const avg = (arch: string, f: (x: ReturnType<typeof rollIdentity>) => number) => {
      const xs = Array.from({ length: 400 }, (_, i) => rollIdentity(3, `a${i}`)).filter((x) => x.arch === arch);
      return xs.reduce((s, x) => s + f(x), 0) / xs.length;
    };
    expect(avg('marsh', horseMassKg)).toBeGreaterThan(avg('trail', horseMassKg) + 80);
    expect(avg('ridge', (x) => x.build)).toBeLessThan(avg('trail', (x) => x.build));
    expect(horseStage(0)).toBe('foal');
    expect(horseStage(2)).toBe('young');
    expect(horseStage(8)).toBe('adult');
    expect(horseStage(20)).toBe('senior');
  });

  it('sanitize keeps good identities and drops broken ones', () => {
    const good = rollIdentity(1, 'h1');
    const out = sanitizeHorseLife({ ids: { h1: { ...good, care: { water: 900, groom: -5, rest: 50 } }, bad: { arch: 'dragon', sex: 'mare' }, x: null } });
    expect(Object.keys(out!.ids)).toEqual(['h1']);
    expect(out!.ids.h1!.care).toEqual({ water: 100, groom: 0, rest: 50 });
    expect(sanitizeHorseLife(null)).toBeUndefined();
    expect(sanitizeHorseLife({ ids: 'x' })).toBeUndefined();
  });
});

describe('WQ3 H1a in the live game', () => {
  const tick = (g: { tick: (dt: number) => void }, sec: number) => {
    for (let t = 0; t < sec; t += 0.05) g.tick(0.05);
  };

  it('every horse gets an identity; the tamed starter horse is owned; wild horses form herds', async () => {
    const { createGame } = await import('../shared/index.ts');
    const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
    tick(g, 1.2);
    const ids = g.state.horseLife!.ids;
    expect(Object.keys(ids).sort()).toEqual(g.state.horses.map((h) => h.id).sort());
    for (const h of g.state.horses) expect(ids[h.id]).toMatchObject({ ...rollIdentity(5, h.id), owner: ids[h.id]!.owner, herd: ids[h.id]!.herd, care: ids[h.id]!.care });
    const starter = g.state.horses.find((h) => h.tamed)!;
    expect(ids[starter.id]!.owner).toBe(g.state.activeId);
    expect(ids[starter.id]!.herd).toBeNull();
    const wild = g.state.horses.filter((h) => !h.tamed);
    for (const h of wild) expect(ids[h.id]!.owner).toBeNull();
    // single-link herds: two wild horses close together share a herd
    for (const a of wild) {
      for (const b of wild) {
        if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) <= HORSE_LIFE.herdLinkM) expect(ids[a.id]!.herd).toBe(ids[b.id]!.herd);
      }
    }
    expect(wild.some((h) => ids[h.id]!.herd)).toBe(true);
    // the herd is named after a mare when it has one
    const herd = ids[wild.find((h) => ids[h.id]!.herd)!.id]!.herd!;
    const members = wild.filter((h) => ids[h.id]!.herd === herd).map((h) => ids[h.id]!);
    const lead = ids[herd.slice(5)]!;
    if (members.some((m) => m.sex === 'mare')) expect(lead.sex).toBe('mare');
  });

  it('a horse tamed later gets an owner and leaves its herd; its age grows with game days', async () => {
    const { createGame } = await import('../shared/index.ts');
    const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
    tick(g, 0.2);
    const h = g.state.horses.find((x) => !x.tamed)!;
    const id = g.state.horseLife!.ids[h.id]!;
    g.state.player.position.x = h.x + 2;
    g.state.player.position.z = h.z;
    h.tamed = true;
    tick(g, 0.2);
    expect(id.owner).toBe(g.state.activeId);
    expect(id.herd).toBeNull();
    const y0 = horseAgeYears(g.state, id);
    g.state.simTime += HORSE_LIFE.daysPerYear * 120 * 2;
    expect(horseAgeYears(g.state, id)).toBe(y0 + 2);
  });

  it('care runs down only for owned horses outside a stable, floors at 0, and no horse is ever lost', async () => {
    const { createGame } = await import('../shared/index.ts');
    const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
    tick(g, 0.2);
    const n = g.state.horses.length;
    const own = g.state.horses.find((h) => h.tamed)!;
    const wild = g.state.horses.find((h) => !h.tamed)!;
    const ids = g.state.horseLife!.ids;
    // two game days in big steps
    for (let i = 0; i < 240; i++) g.tick(1);
    expect(ids[own.id]!.care.water).toBe(0);
    expect(ids[own.id]!.care.groom).toBeLessThan(100);
    expect(ids[wild.id]!.care).toEqual({ water: 100, groom: 100, rest: 100 });
    expect(horseNeeds(own, ids[own.id]!)).toContain('water');
    expect(g.state.horses.length).toBe(n);
    // a stabled horse (H1b sets this) does not run down
    ids[own.id]!.stable = 'st:test';
    ids[own.id]!.care.groom = 50;
    for (let i = 0; i < 60; i++) g.tick(1);
    expect(ids[own.id]!.care.groom).toBe(50);
  });

  it('identities, owners and care survive save/load without a reroll', async () => {
    const { createGame } = await import('../shared/index.ts');
    const { serializeState, applySaveBlob, decodeSaveCode } = await import('../shared/save.ts');
    const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
    tick(g, 0.5);
    const ids = g.state.horseLife!.ids;
    const own = g.state.horses.find((h) => h.tamed)!;
    ids[own.id]!.care.groom = 33;
    ids[own.id]!.owner = 'someone';
    const blob = JSON.parse(decodeSaveCode(serializeState(g.state)));
    const g2 = createGame({ seed: 5, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(g2.state.horseLife!.ids).toEqual(ids);
    tick(g2, 0.1);
    expect(g2.state.horseLife!.ids[own.id]!.owner).toBe('someone');
  });
});
