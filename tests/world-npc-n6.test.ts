/**
 * T-36 OD-2a N6 — fixes for the lead's QA flags (qa-tester.ts):
 * - "works on thin air": yard workers gather at one fixed spot per kind (clear of buildings, dry), face it, hold the
 *   right tool and the client draws the pile in front of them; build/farm work carries its target id;
 * - "teleports": the client re-picked the 1–3 nearest villagers every frame, so the set churned; still 3 (the frame call budget), but a shown villager keeps its place (hysteresis),
 *   and the drawn yaw turns instead of snapping.
 * Pure rules only (npc-style has no three.js).
 */
import { LEGACY_SKY_CLOCK } from '../shared/world-climate.ts'; // whole days in a few hundred sim seconds: the legacy 4.8-minute sky clock
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { villagerWet } from '../shared/world/npc-water.ts';
import { yardKindOf, yardSpot } from '../shared/world/village-yard.ts';
import { pickShownVillagers, turnToward, villagerDrawCap, villagerRankDist, villagerToolNow, villagerWork, villagerYardProp } from '../client/src/actors/npc-style.ts';

describe('N6 yard spots (shared)', () => {
  it.each([1, 2] as const)('world v%i: one spot per kind, 6–9.5 m from the centre, clear of buildings, dry, stable', (V) => {
    const g = createGame({ seed: 42, worldV: V, skyClock: LEGACY_SKY_CLOCK });
    const wet = villagerWet(createHeightContext(42, 'moontrail', V));
    for (const v of g.state.villages) {
      for (const k of ['tree', 'stone', 'fiber'] as const) {
        const s = yardSpot(v, k, wet);
        expect(yardSpot(v, k, wet)).toBe(s);
        const r = Math.hypot(s.x - v.center.x, s.z - v.center.z);
        expect(r).toBeGreaterThan(6);
        expect(r).toBeLessThan(9.5);
        expect(wet(s.x, s.z)).toBe(false);
        for (const b of v.buildings) expect(Math.hypot(b.x - s.x, b.z - s.z), `${v.id} ${k} ${b.type}`).toBeGreaterThanOrEqual(3.5);
      }
    }
    expect(yardKindOf('yard:stone')).toBe('stone');
    expect(yardKindOf(null)).toBe('tree');
  });

  it.each([1, 2] as const)('world v%i: nobody works on thin air — yard workers at their pile facing it, all work has a target', (V) => {
    const g = createGame({ seed: 7, worldV: V, skyClock: LEGACY_SKY_CLOCK });
    let yardWork = 0;
    let air = 0;
    for (let i = 0; i < 3000; i++) {
      if (i % 1000 === 0) {
        const v = g.state.villages[(i / 1000) % g.state.villages.length]!;
        g.state.player.position.x = v.center.x + 6;
        g.state.player.position.z = v.center.z + 6;
      }
      g.tick(0.1);
      for (const n of g.state.npcs) {
        if (n.anim !== 'work' && n.anim !== 'build') continue;
        if (n.taskTargetId == null) air++;
        if (n.taskKind === 'yard' && n.taskTargetId?.startsWith('yard:')) {
          yardWork++;
          const v = g.state.villages.find((x) => x.id === n.villageId)!;
          const s = yardSpot(v, yardKindOf(n.taskTargetId), villagerWet(createHeightContext(7, 'moontrail', V)));
          const d = Math.hypot(s.x - n.x, s.z - n.z);
          expect(d).toBeLessThan(2.4);
          const face = Math.atan2(s.x - n.x, s.z - n.z);
          expect(Math.abs(Math.atan2(Math.sin(face - n.yaw), Math.cos(face - n.yaw)))).toBeLessThan(0.6);
        }
      }
    }
    expect(yardWork).toBeGreaterThan(50);
    expect(air).toBe(0);
  }, 120_000);
});

describe('N6 client rules (pure)', () => {
  it('yard work holds the tool of the pile and shows the pile only once there', () => {
    const base = { profession: 'porter', taskKind: 'yard', anim: 'work' } as const;
    expect(villagerYardProp({ ...base, taskTargetId: 'yard:stone' })).toBe('stone');
    expect(villagerWork({ ...base, taskTargetId: 'yard:stone' })).toBe('pick');
    expect(villagerToolNow({ ...base, taskTargetId: 'yard:tree' })).toBe('axe');
    expect(villagerToolNow({ ...base, taskTargetId: 'yard:fiber' })).toBe('sickle');
    expect(villagerYardProp({ ...base, anim: 'walk', taskTargetId: 'yard:tree' })).toBeNull();
    expect(villagerYardProp({ ...base, anim: 'idle', taskTargetId: 'yard:tree' })).toBe('tree'); // the pause between cycles
    expect(villagerYardProp({ ...base, taskTargetId: 'shore' })).toBeNull();
    expect(villagerToolNow({ profession: 'fisher', taskKind: 'yard', anim: 'work', taskTargetId: 'shore' })).toBe('rod');
    expect(villagerToolNow({ profession: 'farmer', taskKind: 'idle', anim: 'idle' })).toBeNull();
  });

  it('draw set: within the cap; a shown villager keeps its place unless a newcomer is 4 m nearer; past 80 m it goes', () => {
    expect(villagerDrawCap(0)).toBe(3);
    expect(villagerDrawCap(5)).toBe(1);
    expect(villagerRankDist({ anim: 'work' }, 8)).toBe(3);
    expect(villagerRankDist({ anim: 'walk' }, 8)).toBe(8);
    const list = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, d: 5 + i * 3 }));
    const first = pickShownVillagers(list, new Set(), 3).map((x) => x.id);
    expect(first).toEqual(['n0', 'n1', 'n2']);
    // n3 walks 1 m nearer than n2 (the old rule swapped them = pop): no swap
    const shuffled = list.map((x) => (x.id === 'n3' ? { ...x, d: 10 } : x));
    expect(pickShownVillagers(shuffled, new Set(first), 3).map((x) => x.id).sort()).toEqual(['n0', 'n1', 'n2']);
    // n3 comes 5 m nearer than n2: it takes n2's place
    const nearer = list.map((x) => (x.id === 'n3' ? { ...x, d: 5.5 } : x));
    expect(pickShownVillagers(nearer, new Set(first), 3).map((x) => x.id).sort()).toEqual(['n0', 'n1', 'n3']);
    // never above the cap, and a lower cap drops the farthest
    expect(pickShownVillagers(list, new Set(list.map((x) => x.id)), 3)).toHaveLength(3);
    expect(pickShownVillagers(list, new Set(first), 1).map((x) => x.id)).toEqual(['n0']);
    // close up the margin shrinks: someone 3.4 m away replaces a shown one at 7 m
    const close = [{ id: 'a', d: 5 }, { id: 'b', d: 6 }, { id: 'c', d: 7 }, { id: 'w', d: 3.4 }];
    expect(pickShownVillagers(close, new Set(['a', 'b', 'c']), 3).map((x) => x.id).sort()).toEqual(['a', 'b', 'w']);
    // a zero cap (heavy render pressure) draws nobody and never throws
    expect(pickShownVillagers(list, new Set(['n0']), 0)).toEqual([]);
    // beyond 80 m it goes
    expect(pickShownVillagers([{ id: 'a', d: 85 }], new Set(['a']), 3)).toEqual([]);
  });

  it('turnToward: at most rate·dt per frame, the short way round, lands exactly', () => {
    expect(turnToward(0, 1, 0.1)).toBeCloseTo(0.7, 6);
    expect(turnToward(0, 0.3, 0.1)).toBe(0.3);
    expect(turnToward(3.0, -3.0, 0.01)).toBeGreaterThan(3.0); // across ±π, not the long way
  });
});
