import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { crateX, cratesKey, GEAR_WRAP, TAG_COLORS, tagColor, waitingAt, CRATES_MAX } from '../client/src/world/hub-crates-model.ts';

const world = (book: unknown, players = ['p1', 'p2']) =>
  ({ activeId: 'p1', players: Object.fromEntries(players.map((p) => [p, { id: p }])), market: { book } }) as unknown as GameState;

describe('GFX-28 your goods wait at the hub', () => {
  it("members' goods and gear waiting at this hub, most first; village and caravan accounts left out", () => {
    const st = world({
      box: {
        p1: { meadow: { wood: 12, stone: 3 }, ridge: { ingot: 4 } },
        p2: { meadow: { plank: 30 } },
        'npc:meadow': { meadow: { wood: 99 } },
        'car:meadow': { meadow: { stone: 50 } },
      },
      lotBox: { p1: { meadow: [{ id: 'axe', uid: 'u1', qty: 1 }, { id: 'pick', uid: 'u2', qty: 1 }] } },
    });
    const w = waitingAt(st, 'meadow');
    expect(w.map((x) => x.pid)).toEqual(['p2', 'p1']);
    expect(w[1].goods).toEqual([{ id: 'wood', qty: 12 }, { id: 'stone', qty: 3 }, { id: GEAR_WRAP, qty: 2 }]);
    expect(w[0].color).toBe(tagColor('p2'));
    expect(waitingAt(st, 'ridge')).toEqual([{ pid: 'p1', color: tagColor('p1'), goods: [{ id: 'ingot', qty: 4 }] }]);
  });

  it('nothing waiting (or claimed: empty boxes) → no crate', () => {
    expect(waitingAt(world(undefined), 'meadow')).toEqual([]);
    expect(waitingAt(world({ box: { p1: { meadow: { wood: 0 } } }, lotBox: { p1: { meadow: [] } } }), 'meadow')).toEqual([]);
  });

  it('tag colours are stable per member and from the palette; crates line up past the table end', () => {
    expect(tagColor('p1')).toBe(tagColor('p1'));
    for (const p of ['p1', 'p2', 'p3', 'anna', 'dad']) expect(TAG_COLORS).toContain(tagColor(p));
    expect(new Set(['p1', 'p2', 'p3', 'p4'].map(tagColor)).size).toBeGreaterThan(1);
    const xs = Array.from({ length: CRATES_MAX }, (_, k) => crateX(k, 1.7));
    expect(xs[0]).toBeLessThan(-0.85);
    for (let k = 1; k < xs.length; k++) expect(xs[k]).toBeLessThan(xs[k - 1] - 0.6);
  });

  it('at most CRATES_MAX crates; the key follows who waits and the look of their goods', () => {
    const many = world({ box: Object.fromEntries(['p1', 'p2', 'p3', 'p4', 'p5'].map((p, i) => [p, { meadow: { wood: i + 1 } }])) }, ['p1', 'p2', 'p3', 'p4', 'p5']);
    expect(waitingAt(many, 'meadow').length).toBe(CRATES_MAX);
    const k = (q: number) => cratesKey('meadow', waitingAt(world({ box: { p1: { meadow: { wood: q } } } }), 'meadow'));
    expect(k(40)).toBe(k(41));
    expect(k(40)).not.toBe(k(1));
  });
});
