/* COMBAT — room-sim restart guard (docs/requests.md "T-36 W7 restart guard"): with a save, the world version comes from
   the save, whatever the caller passes; a save that cannot be loaded is never overwritten (save() hands the original bytes
   back). Family worlds are never lost to a restart or an update. Also: Jacqueline's fiber help uses the W9b grid lookup
   on a big v2 world and still gathers. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { snapshotWorldV } from '../shared/migrate/world-version.ts';
import { createGame } from '../shared/index.ts';

function played(worldV: 1 | 2) {
  const r = new RoomSim({ seed: 21, worldV });
  r.join('ann', { profile: 'adult', char: 'hero' });
  for (let k = 0; k < 20; k++) {
    r.command('ann', { type: 'move', x: 1, z: 0.3 });
    r.advance(0.25);
    r.takeEvents();
  }
  return r;
}

describe('room-sim restart guard', () => {
  it('a v2 save loaded WITHOUT worldV (today\'s hub) comes back as the same v2 world, not a fresh v1 one', () => {
    const saved = played(2).save();
    expect(snapshotWorldV(saved)).toBe(2);
    const r = new RoomSim({ seed: 21, save: saved });
    expect(r.loadFailed).toBe(false);
    expect(r.game.state.worldV).toBe(2);
    expect(r.save()).toBe(saved);
  });
  it('a v1 save loaded with worldV: 2 stays v1 (the save wins)', () => {
    const saved = played(1).save();
    const r = new RoomSim({ seed: 21, worldV: 2, save: saved });
    expect(r.game.state.worldV ?? 1).toBe(1);
    expect(r.save()).toBe(saved);
  });
  it('a save that cannot be loaded is kept byte for byte: the autosave never overwrites it with a fresh world', () => {
    for (const bad of ['{"state":', '{"nope":1}']) {
      const r = new RoomSim({ seed: 21, save: bad });
      expect(r.loadFailed).toBe(true);
      r.join('ann', { profile: 'adult', char: 'hero' });
      r.advance(1);
      expect(r.save()).toBe(bad);
    }
  });
});

describe('Jacqueline fiber help on a big v2 world (W9b grid lookup)', () => {
  it('she still gathers a fiber bush next to her', () => {
    const g = createGame({ seed: 3, worldV: 2 });
    expect(g.state.resources.length).toBeGreaterThan(64); // the grid path, not the small-world shortcut
    const j = g.state.companions.jacqueline;
    const bush = g.state.resources.find((n) => n.kind === 'fiber')!;
    Object.assign(bush, { hp: 5 });
    Object.assign(j, { controller: 'ai', mode: 'follow', x: bush.x + 1, z: bush.z }); // she helps only while following
    const p = g.state.player.position;
    p.x = bush.x + 3;
    p.z = bush.z + 1;
    const have = () => g.state.inventory.filter((s) => s.id === 'fiber').reduce((a, s) => a + s.qty, 0);
    const f0 = have();
    for (let t = 0; t < 4; t += 0.05) {
      j.x = bush.x + 1;
      j.z = bush.z;
      g.tick(0.05);
    }
    expect(have()).toBeGreaterThan(f0);
  });
});
