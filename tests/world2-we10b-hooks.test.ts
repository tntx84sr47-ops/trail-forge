import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { bakeProject, emptyDelta } from '../shared/world/terrain-delta.ts';
import { serializeState } from '../shared/save.ts';

const c = createHeightContext(42, 'moontrail', 2);
const P = { x: 300, z: 300, yaw: 0, length: 10, width: 8, startY: c.heightAt(300, 300) + 2, grade: 0, crossfall: 0 };
const D = bakeProject(c.heightAt, emptyDelta(), P).delta;
const IN = [300, 305] as const; // inside the terrace
const OUT = [500, 500] as const;

describe('WE10b hooks: the game reads earthworks from its save (nothing writes them yet)', () => {
  it('no earthworks: saves carry no field, heights are the base (v1 and v2)', () => {
    for (const worldV of [1, 2] as const) {
      const g = createGame({ seed: 42, worldV });
      expect(serializeState(g.state).includes('terrainDelta')).toBe(false);
      expect(g.serialize().includes('terrainDelta')).toBe(false);
      const base = createHeightContext(42, 'moontrail', worldV);
      for (let k = 0; k < 50; k++) expect(g.heightAt(k * 17 - 400, 380 - k * 13)).toBe(base.heightAt(k * 17 - 400, 380 - k * 13));
    }
  });

  it('a v2 save with a terrace loads it; save -> load keeps it; the base context is untouched', () => {
    const g0 = createGame({ seed: 42, worldV: 2 });
    g0.state.terrainDelta = D;
    const g1 = createGame({ seed: 42, worldV: 2, save: serializeState(g0.state) } as never);
    expect(g1.state.terrainDelta).toEqual(D);
    expect(g1.heightAt(...IN)).toBeCloseTo(P.startY, 1);
    expect(g1.heightAt(...OUT)).toBe(c.heightAt(...OUT));
    expect(c.heightAt(...IN)).not.toBeCloseTo(P.startY, 1);
    const g2 = createGame({ seed: 42, worldV: 2, save: serializeState(g1.state) } as never);
    expect(g2.heightAt(...IN)).toBe(g1.heightAt(...IN));
    for (let k = 0; k < 40; k++) g2.step();
    expect(Number.isFinite(g2.state.player.position.y)).toBe(true);
  });

  it('importSave of a copy without earthworks puts the base ground back (any rev)', () => {
    const plain = serializeState(createGame({ seed: 42, worldV: 2 }).state);
    const g0 = createGame({ seed: 42, worldV: 2 });
    g0.state.terrainDelta = D;
    const g = createGame({ seed: 42, worldV: 2, save: serializeState(g0.state) } as never);
    expect(g.heightAt(...IN)).toBeCloseTo(P.startY, 1);
    g.command({ type: 'importSave', code: plain, silent: true } as never);
    g.step();
    expect(g.state.terrainDelta).toBeUndefined();
    expect(g.heightAt(...IN)).toBe(c.heightAt(...IN));
  });

  it('a room snapshot (serialize/deserialize) carries the ground; a v1 world never takes a delta', () => {
    const g0 = createGame({ seed: 42, worldV: 2 });
    g0.state.terrainDelta = D;
    const room = createGame({ seed: 42, worldV: 2 });
    expect(room.deserialize(g0.serialize())).not.toBe(false);
    expect(room.heightAt(...IN)).toBeCloseTo(P.startY, 1);
    const v1 = createGame({ seed: 42, worldV: 1 });
    const s1 = JSON.parse(v1.serialize());
    s1.state.terrainDelta = D;
    v1.deserialize(JSON.stringify(s1));
    const b1 = createHeightContext(42, 'moontrail', 1);
    expect(v1.heightAt(...IN)).toBe(b1.heightAt(...IN));
    // a damaged delta in a save never breaks the load
    const g3 = createGame({ seed: 42, worldV: 2 });
    (g3.state as { terrainDelta?: unknown }).terrainDelta = { v: 1, base: 2, rev: 'x', tiles: 5 };
    const g4 = createGame({ seed: 42, worldV: 2, save: serializeState(g3.state) } as never);
    expect(g4.heightAt(...IN)).toBe(c.heightAt(...IN));
  });
});
