/* ==== LIVEOPS ==== S-920c501: «🧭 Где это?» on a child's ask-to-bring toast — the nearest crate holding the item. */
import { describe, expect, it } from 'vitest';
import { approach, ASK_WHERE_MAX_M, nearestBoxWith } from '../client/src/net/ask-where';
import { CONTAINER_IDS } from '../shared/container';

const crate = (x: number, z: number, rows: { id: string; qty: number }[]) => ({ id: 'crate', x, z, store: { slots: rows } });

describe('S-920c501: nearest crate with the asked item', () => {
  it('picks the nearest crate that really holds the item', () => {
    const builds = [crate(30, 0, [{ id: 'wood', qty: 5 }]), crate(10, 0, [{ id: 'stone', qty: 9 }]), crate(-20, 0, [{ id: 'wood', qty: 1 }]), { id: 'wall', x: 1, z: 0 }];
    expect(nearestBoxWith(builds, 'wood', { x: 0, z: 0 }, CONTAINER_IDS)).toEqual({ x: -20, z: 0, d: 20 });
  });
  it('empty rows, other items, other builds and far boxes do not count', () => {
    expect(nearestBoxWith([crate(5, 0, [{ id: 'wood', qty: 0 }])], 'wood', { x: 0, z: 0 }, CONTAINER_IDS)).toBeNull();
    expect(nearestBoxWith([{ id: 'wall', x: 1, z: 0, store: { slots: [{ id: 'wood', qty: 3 }] } }], 'wood', { x: 0, z: 0 }, CONTAINER_IDS)).toBeNull();
    expect(nearestBoxWith([crate(ASK_WHERE_MAX_M + 1, 0, [{ id: 'wood', qty: 3 }])], 'wood', { x: 0, z: 0 }, CONTAINER_IDS)).toBeNull();
    expect(nearestBoxWith([], 'wood', { x: 0, z: 0 }, CONTAINER_IDS)).toBeNull();
  });
  it('the walk stops 1.5 m short of the box, on the child’s side', () => {
    const p = approach({ x: 10, z: 0 }, { x: 0, z: 0 });
    expect(p.x).toBeCloseTo(8.5);
    expect(p.z).toBeCloseTo(0);
    expect(approach({ x: 1, z: 0 }, { x: 0, z: 0 })).toEqual({ x: 0, z: 0 }); // already there
  });
});
