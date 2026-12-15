import { describe, expect, it } from 'vitest';
import { heldCondition, lookKey, RUST, tintHex, toolLook } from '../client/src/actors/held-look-model.ts';
import { itemMax } from '../shared/repair.ts';
import type { GameState } from '../shared/types.ts';

const st = (inventory: unknown[], toolDurability: Record<string, number> = {}) => ({ inventory, toolDurability, activeId: 'p1' }) as unknown as GameState;

describe('GFX-15 held tool look (model)', () => {
  it('reads the instance the game wears: grade and condition', () => {
    const max = itemMax('axe', 4);
    const c = heldCondition(st([{ id: 'axe', qty: 1, uid: 'u1', g: 4, dur: max / 4, eq: 1 }]), 'axe');
    expect(c?.grade).toBe(4);
    expect(c?.cond).toBeCloseTo(0.25, 2);
    expect(heldCondition(st([]), null)).toBeNull();
  });

  it('a fresh and a half-used tool look the same; wear rusts from half down; broken is full rust', () => {
    expect(toolLook(0, 1).rust).toBe(0);
    expect(toolLook(0, 0.5).rust).toBe(0);
    expect(toolLook(0, 0.25).rust).toBeGreaterThan(0.3);
    expect(toolLook(0, 0).rust).toBe(1);
    for (let c = 0; c < 1; c += 0.05) expect(toolLook(0, c).rust).toBeGreaterThanOrEqual(toolLook(0, c + 0.05).rust);
    expect(toolLook(0, 0.1).rough).toBeGreaterThan(0.2);
  });

  it('grades read differently; only legendary glints, and rust puts the glint out', () => {
    const iron = 0x8d9196;
    const looks = ([0, 1, 2, 3, 4] as const).map((g) => tintHex(iron, toolLook(g, 1).metal, RUST, 0));
    expect(new Set(looks).size).toBe(5);
    const leg = looks[4]!;
    expect((leg >> 16) & 255).toBeGreaterThan(leg & 255); // warm (more red than blue)
    const blued = looks[3]!;
    expect(blued & 255).toBeGreaterThan((blued >> 16) & 255); // masterwork blued
    expect(toolLook(3, 1).glowI).toBe(0);
    expect(toolLook(4, 1).glowI).toBeGreaterThan(0);
    expect(toolLook(4, 0).glowI).toBe(0);
  });

  it('tint math: no change at mul 1 / t 0, full target at t 1; key bands by 20 %', () => {
    expect(tintHex(0x8d9196, [1, 1, 1], RUST, 0)).toBe(0x8d9196);
    expect(tintHex(0x8d9196, [1, 1, 1], RUST, 1)).toBe(RUST);
    expect(lookKey('axe', 2, 0.91)).toBe(lookKey('axe', 2, 0.95));
    expect(lookKey('axe', 2, 0.5)).not.toBe(lookKey('axe', 2, 0.1));
  });
});

describe('GFX-15 held tool look: which instance', () => {
  it('an unequipped crafted axe does not change the starter axe look; the legacy per-id durability is used', () => {
    const c = heldCondition(st([{ id: 'axe', qty: 1, uid: 'u2', g: 4, dur: 1 }], { axe: 40 }), 'axe');
    expect(c).toEqual({ grade: 0, cond: 0.4 });
  });
});
