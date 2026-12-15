import { describe, expect, it } from 'vitest';
import { memberGear, memberTool, memberToolCondition, memberView, RIDER_TOOLS } from '../client/src/net/remote-held-model.ts';
import { heldCondition } from '../client/src/actors/held-look-model.ts';
import { itemMax } from '../shared/repair.ts';
import { readFileSync } from 'node:fs';
import type { GameState } from '../shared/types.ts';

const axeMax = itemMax('axe', 3);
const slice = {
  player: { mounted: false },
  hotbar: ['axe', 'pickaxe', null],
  hotbarIndex: 0,
  inventory: [{ id: 'axe', qty: 1, uid: 'b-axe', g: 3, dur: axeMax * 0.1, eq: 1 }],
  toolDurability: { pickaxe: 40 },
  equipment: { chest: 'canvas_coat' },
  equipQ: { chest: { g: 1, dur: 0 } },
};
const state = {
  activeId: 'A',
  hotbar: ['knife'],
  hotbarIndex: 0,
  inventory: [],
  toolDurability: {},
  equipment: {},
  equipQ: {},
  slices: { B: slice },
} as unknown as GameState;

describe('GFX-17 other members hold their real tool and show its wear (model)', () => {
  it('reads a member from their own slice, the active member from the top level, unknown as null', () => {
    expect(memberView(state, 'B')).toBe(slice);
    expect(memberView(state, 'A')).toBe(state);
    expect(memberView(state, 'Z')).toBeNull();
    expect(memberView(state, '')).toBeNull();
  });

  it('holds the selected hotbar item; nothing while asleep or for an empty slot', () => {
    const b = memberView(state, 'B');
    expect(memberTool(b)).toBe('axe');
    expect(memberTool(b, true)).toBeNull();
    expect(memberTool({ ...b!, hotbarIndex: 2 })).toBeNull();
    expect(memberTool(null)).toBeNull();
  });

  it('a rider shows only a riding weapon, as the local hero (same list as main.ts MOUNTED_TOOLS)', () => {
    const rider = { ...slice, player: { mounted: true } } as never;
    expect(memberTool(rider)).toBeNull();
    expect(memberTool({ ...(rider as object), hotbar: ['bow'], hotbarIndex: 0 } as never)).toBe('bow');
    const main = readFileSync('client/src/main.ts', 'utf8');
    const list = /const MOUNTED_TOOLS[^\n]*new Set\(\[([^\]]*)\]/.exec(main)?.[1];
    expect(list && [...list.matchAll(/'([^']+)'/g)].map((x) => x[1]).sort()).toEqual([...RIDER_TOOLS].sort());
  });

  it('the tool look comes from that member\'s own instance (grade + wear), else their legacy durability', () => {
    const b = memberView(state, 'B');
    expect(memberToolCondition(b, 'axe')).toEqual({ grade: 3, cond: expect.closeTo(0.1, 3) });
    expect(memberToolCondition(b, 'pickaxe')).toEqual({ grade: 0, cond: 0.4 });
    // the same reading the local hero gets for the same fields
    expect(memberToolCondition(b, 'axe')).toEqual(heldCondition({ ...state, inventory: slice.inventory } as unknown as GameState, 'axe'));
    expect(memberToolCondition(b, null)).toBeNull();
  });

  it('gear wear comes from that member\'s equipQ, not the viewer\'s', () => {
    expect(memberGear(memberView(state, 'B'))).toEqual([{ slot: 'chest', id: 'canvas_coat', cond: 0 }]);
    expect(memberGear(memberView(state, 'A'))).toEqual([]);
    expect(memberGear(null)).toEqual([]);
  });
});
