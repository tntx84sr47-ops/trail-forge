// MAP-LAIRS (COMBAT): open-world boss lairs on the world map — pure model (shared/combat/lair-marks.ts).
import { describe, expect, test } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { APPROACH_GAP, KNOWN_NEAR, allLairs, lairApproach, lairMarks } from '../shared/combat/lair-marks.ts';
import { ARENA_TRIGGER_MARGIN, REMATCH_SEC, arenaRecords } from '../shared/combat/arenas.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';

const OPEN = ['boss_breakwood', 'boss_murk_guardian', 'boss_squall', 'boss_white_elk', 'boss_lost_lights_turtle'];

describe('MAP-LAIRS lair marks', () => {
  for (const v of [1, 2] as const) {
    test(`v${v}: the 5 open-world lairs, no story boss, no dungeon boss`, () => {
      const g = createGame({ seed: 7, worldV: v } as never);
      expect(allLairs(g.state).map((a) => a.id).sort()).toEqual([...OPEN].sort());
    });
  }

  test('fog of war: unknown at start, known by region, by finish or by standing near', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const st = g.state;
    expect(lairMarks(st)).toEqual([]);
    st.discovered = [...(st.discovered ?? []), 'region:ridge'];
    expect(lairMarks(st).map((m) => m.id).sort()).toEqual(['boss_squall', 'boss_white_elk']);
    arenaRecords(st).boss_lost_lights_turtle = { wins: 1 };
    expect(lairMarks(st).map((m) => m.id)).toContain('boss_lost_lights_turtle');
    const b = allLairs(st).find((a) => a.id === 'boss_breakwood')!;
    st.player.position.x = b.x + KNOWN_NEAR - 5;
    st.player.position.z = b.z;
    expect(lairMarks(st).map((m) => m.id)).toContain('boss_breakwood');
    st.player.position.x = b.x + KNOWN_NEAR + 5;
    expect(lairMarks(st).map((m) => m.id)).not.toContain('boss_breakwood');
  });

  test('state: wild → awake → resting (min left) → calmed ×N', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const st = g.state;
    st.discovered = [...(st.discovered ?? []), 'region:ridge'];
    const at = (id: string) => lairMarks(st).find((m) => m.id === id)!;
    expect(at('boss_white_elk').state).toBe('wild');
    const c = ensureCombat(st) as ReturnType<typeof ensureCombat> & { clock?: number };
    c.bosses = [{ uid: 'b1', id: 'boss_white_elk', mode: 'idle' } as never];
    expect(at('boss_white_elk').state).toBe('awake');
    c.bosses = [{ uid: 'b1', id: 'boss_white_elk', mode: 'calmed' } as never];
    c.clock = 1000;
    arenaRecords(st).boss_white_elk = { wins: 2, doneAt: 1000 - 60 };
    const m = at('boss_white_elk');
    expect(m.state).toBe('resting');
    expect(m.restSec).toBe(REMATCH_SEC - 60);
    expect(m.wins).toBe(2);
    c.clock = 1000 + REMATCH_SEC;
    expect(at('boss_white_elk').state).toBe('calmed');
    expect(at('boss_white_elk').restSec).toBe(0);
  });

  test('read-only: drawing the marks writes nothing to the state', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const st = g.state;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    const before = JSON.stringify(st);
    expect(lairMarks(st)).toHaveLength(5);
    expect(JSON.stringify(st)).toBe(before);
  });

  test('MAP-LAIRS-2: a map walk stops just outside the wake ring, on the walker\'s side', () => {
    const l = { x: 100, z: -50, radius: 32 };
    const stop = l.radius + ARENA_TRIGGER_MARGIN + APPROACH_GAP;
    const to = lairApproach(l, { x: 100, z: 400 })!;
    expect(to.x).toBeCloseTo(100);
    expect(to.z).toBeCloseTo(-50 + stop);
    expect(Math.hypot(to.x - l.x, to.z - l.z)).toBeGreaterThan(l.radius + ARENA_TRIGGER_MARGIN);
    expect(lairApproach(l, { x: 100 + stop - 1, z: -50 }), 'already that close: no walk').toBeNull();
    const g = createGame({ seed: 7, worldV: 2 } as never);
    for (const a of allLairs(g.state)) expect(a.radius).toBeGreaterThan(0);
  });
});
