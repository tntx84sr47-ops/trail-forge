/* COMBAT — room snapshot shape guard (ITEMS I10 suggestion). A damaged room snapshot used to load and then crash the room
   at load, at the first join or on the first tick. Now RoomSim refuses it before it touches the game, runs a fresh world,
   and save() hands the original bytes back (a family world is never overwritten). Real snapshots load untouched. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { snapshotProblems } from '../server/world/snapshot-guard.ts';

type Snap = { state: Record<string, unknown> };
function played(worldV: 1 | 2): string {
  const r = new RoomSim({ seed: 21, worldV });
  r.join('ann', { profile: 'adult', char: 'hero' });
  r.join('mia', { profile: 'child', char: 'hero' });
  for (let k = 0; k < 40; k++) {
    r.command('ann', { type: 'move', x: 1, z: 0.3 } as never);
    r.command('mia', { type: 'move', x: -0.5, z: 1 } as never);
    r.advance(0.25);
    r.takeEvents();
  }
  r.leave?.('mia');
  return r.save();
}
function run(r: RoomSim) {
  r.join('ann', { profile: 'adult', char: 'hero' });
  for (let i = 0; i < 12; i++) {
    r.command('ann', { type: 'move', x: 1, z: 0 } as never);
    r.advance(0.25);
    r.takeEvents();
  }
}

const DAMAGE: Record<string, (s: Snap) => void> = {
  'players = 5': (s) => (s.state.players = 5),
  'slices = null': (s) => (s.state.slices = null),
  'resources = {}': (s) => (s.state.resources = {}),
  'builds = [null]': (s) => (s.state.builds = [null]),
  'villages = "v"': (s) => (s.state.villages = 'v'),
  'combat = 3': (s) => (s.state.combat = 3),
  'player = null': (s) => (s.state.player = null),
  'labor = null': (s) => (s.state.labor = null),
  'inventory = "x"': (s) => (s.state.inventory = 'x'),
  'a player = "x"': (s) => (s.state.players = { ...(s.state.players as object), ann: 'x' }),
};

describe('room snapshot guard', () => {
  const good1 = played(1);
  it.each(Object.keys(DAMAGE))('%s: refused, room runs a fresh world, the bytes come back verbatim', (name) => {
    const s = JSON.parse(good1) as Snap;
    DAMAGE[name]!(s);
    const bad = JSON.stringify(s);
    const r = new RoomSim({ seed: 21, save: bad });
    expect(r.loadFailed).toBe(true);
    expect(r.loadProblems.length).toBeGreaterThan(0);
    expect(() => run(r)).not.toThrow();
    expect(r.save()).toBe(bad);
  });

  it('every snapshot the game writes (v1 and v2, played by two members) passes and loads', () => {
    for (const v of [1, 2] as const) {
      const saved = v === 1 ? good1 : played(2);
      const tmpl = (JSON.parse(new RoomSim({ seed: 21, worldV: v }).save()) as Snap).state;
      expect(snapshotProblems(JSON.parse(saved), tmpl)).toEqual([]);
      const r = new RoomSim({ seed: 21, save: saved });
      expect(r.loadFailed).toBe(false);
      expect(r.save()).toBe(saved);
      expect(() => run(r)).not.toThrow();
    }
  });

  it('an older snapshot with missing fields still loads (the game fills defaults)', () => {
    const s = JSON.parse(good1) as Snap;
    delete s.state.terrainDelta;
    delete s.state.market;
    const r = new RoomSim({ seed: 21, save: JSON.stringify(s) });
    expect(r.loadProblems).toEqual([]);
  });
});
