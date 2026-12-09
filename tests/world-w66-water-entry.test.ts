import { describe, expect, it } from 'vitest';
import { WaterEntryWatch } from '../shared/world/water-entry.ts';

/** W66 (S-e40530f, S-1c18232): one ring spot per water entry — the hero starts swimming, a log starts to float. */
describe('W66 water entry watch', () => {
  it('edge-triggered; the first look only primes', () => {
    const w = new WaterEntryWatch();
    const p = { position: { x: 1, z: 2 }, swimming: true };
    const logs = [{ id: 'a', x: 5, z: 6, phase: 'float' }];
    expect(w.update(p, logs)).toEqual([]); // already swimming / floating when we first look: no ring
    p.swimming = false;
    expect(w.update(p, logs)).toEqual([]);
    p.swimming = true;
    p.position.x = 3;
    expect(w.update(p, logs)).toEqual([{ kind: 'swim', x: 3, z: 2 }]);
    expect(w.update(p, logs)).toEqual([]); // still swimming
    const more = [...logs, { id: 'b', x: 7, z: 8, phase: 'ground' }];
    expect(w.update(p, more)).toEqual([]);
    more[1]!.phase = 'float';
    expect(w.update(p, more)).toEqual([{ kind: 'log', x: 7, z: 8 }]);
    expect(w.update(p, more)).toEqual([]);
    // a new log that is already floating when it appears (felled straight into the water) rings once
    expect(w.update(p, [...more, { id: 'c', x: 9, z: 9, phase: 'float' }])).toEqual([{ kind: 'log', x: 9, z: 9 }]);
    // gone and back: forgotten, rings again
    expect(w.update(p, [])).toEqual([]);
    expect(w.update(p, [{ id: 'a', x: 5, z: 6, phase: 'float' }])).toEqual([{ kind: 'log', x: 5, z: 6 }]);
  });
});
