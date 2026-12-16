import { describe, expect, it } from 'vitest';
import { FLOWERS, LANE, TORCH_SIDE, doorArt, flicker, laneSide, torchMode } from '../shared/combat/door-art-model.ts';
import { printKindOf } from '../shared/combat/kid-paws.ts';
import { DUNGEONS } from '../shared/combat/dungeons.ts';
import type { DungeonSpace } from '../shared/combat/space-provider.ts';

const sp = (id: string): DungeonSpace => ({ id, entrance: id, chapter: null, region: 'r', mapId: 'm', boss: null, holds: [], x: 10, z: 20, fx: 0, fz: 1 });

describe('DOOR-LIFE torches', () => {
  it('two torches at every door, either side of the lane, outside the doorway', () => {
    for (const d of DUNGEONS) {
      const a = doorArt(sp(d.id));
      expect(a.torches.length).toBe(2);
      expect(a.props.filter((p) => p.k === 'torch').length).toBe(2);
      const sides = a.torches.map((t) => laneSide(a, t.x, t.z)).sort((x, y) => x - y);
      expect(sides[0]).toBeCloseTo(-TORCH_SIDE);
      expect(sides[1]).toBeCloseTo(TORCH_SIDE);
    }
  });

  it('burn while a run is on; a cleared door at night welcomes; else cold', () => {
    expect(torchMode(undefined, false)).toBe('off');
    expect(torchMode(undefined, true)).toBe('off');
    expect(torchMode({ run: true }, false)).toBe('run');
    expect(torchMode({ wins: 1 }, false)).toBe('off');
    expect(torchMode({ wins: 1 }, true)).toBe('welcome');
  });

  it('flicker stays in 0.75..1.2 and the two flames are not in step', () => {
    let diff = 0;
    for (let t = 0; t < 10; t += 0.05) {
      const a = flicker(t, 0);
      const b = flicker(t, 1);
      expect(a).toBeGreaterThanOrEqual(0.75);
      expect(a).toBeLessThanOrEqual(1.2);
      diff += Math.abs(a - b);
    }
    expect(diff).toBeGreaterThan(5);
  });
});

describe('DOOR-LIFE flowers', () => {
  it('a cleared door has wildflowers in the verge, never on the lane', () => {
    for (const d of DUNGEONS) {
      const a = doorArt(sp(d.id));
      expect(a.flowers.length).toBe(FLOWERS);
      for (const f of a.flowers) expect(Math.abs(laneSide(a, f.x, f.z))).toBeGreaterThan(LANE);
    }
  });
});

describe('DOOR-LIFE species prints on the kid map', () => {
  it('hooves, boots, pads and paws', () => {
    expect(printKindOf('slot', 'white_elk')).toBe('hoof');
    expect(printKindOf('slot', 'boar')).toBe('hoof');
    expect(printKindOf('paw', 'crew')).toBe('boot');
    expect(printKindOf('paw', 'captain_soot')).toBe('boot');
    expect(printKindOf('paw', 'golem')).toBe('pad');
    expect(printKindOf('paw', 'wolf')).toBe('paw');
    expect(printKindOf(undefined, undefined)).toBe('paw');
  });
});
