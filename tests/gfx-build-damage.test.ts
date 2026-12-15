import { describe, expect, it } from 'vitest';
import { damageKey, damageLayout, damageQuads, damageStage, hpShare, DAMAGE_MAX, STAGE_AT } from '../client/src/world/build-damage-model.ts';
import { maxHp } from '../shared/building.ts';
import { decayFloor } from '../shared/world/collapse-rules.ts';
import { LANDMARK_HP_MUL } from '../shared/rights.ts';
import type { GameState, PlacedBuild } from '../shared/types.ts';

const wall = (o: Partial<PlacedBuild> = {}): PlacedBuild => ({ uid: 'w1', id: 'wall', mat: 'wood', x: 10, y: 5, z: 20, rot: 0, ...o }) as PlacedBuild;

describe('GFX-18 damaged buildings show it (model)', () => {
  it('stages by share of full durability; a landmark counts its ×MUL full, as buildRepair does', () => {
    expect(damageStage(1)).toBe(0);
    expect(damageStage(STAGE_AT.weathered)).toBe(0);
    expect(damageStage(0.69)).toBe(1);
    expect(damageStage(0.39)).toBe(2);
    expect(damageStage(0.14)).toBe(3);
    expect(hpShare(wall())).toBe(1); // missing hp = full
    expect(hpShare(wall({ hp: 50 }))).toBe(0.5);
    expect(hpShare(wall({ mat: 'stone', hp: 150 }))).toBe(0.5);
    expect(hpShare(wall({ landmark: true, hp: maxHp('wood') }))).toBeCloseTo(1 / LANDMARK_HP_MUL, 5);
  });

  it('Family / Classic decay stops at a quarter: walls there show cracks at worst, never holes', () => {
    const st = { mode: 'family', familyMode: true } as unknown as GameState;
    const floor = decayFloor(st, wall());
    expect(floor).toBeGreaterThan(0);
    expect(damageStage(floor / maxHp('wood'))).toBe(2);
  });

  it('a wall gets both big faces, off the face by a hair, facing out; a crate its four sides', () => {
    const q = damageQuads(wall({ hp: 30 }));
    expect(q).toHaveLength(2);
    expect(q[0]).toMatchObject({ stage: 2, w: expect.closeTo(1.96, 2), h: expect.closeTo(2.156, 3), y: expect.closeTo(6.1, 5) });
    expect(q[0]!.z).toBeGreaterThan(20.1); // +z face (rot 0): d/2 = 0.1 plus the lift
    expect(q[1]!.z).toBeLessThan(19.9);
    expect(Math.abs(q[1]!.yaw - q[0]!.yaw)).toBeCloseTo(Math.PI, 5);
    const c = damageQuads({ ...wall({ hp: 5 }), id: 'crate' } as PlacedBuild);
    expect(c).toHaveLength(4);
    expect(c.every((x) => x.stage === 3)).toBe(true);
  });

  it('an open door turns its overlay with it; sound, unfinished, village-model and window pieces get none', () => {
    const shut = damageQuads(wall({ id: 'door', hp: 50 } as Partial<PlacedBuild>));
    const open = damageQuads(wall({ id: 'door', hp: 50, open: true } as Partial<PlacedBuild>));
    expect(open[0]!.yaw - shut[0]!.yaw).toBeCloseTo(Math.PI / 2, 5);
    expect(damageQuads(wall())).toEqual([]);
    expect(damageQuads(wall({ hp: 10, stage: 'frame' } as Partial<PlacedBuild>))).toEqual([]);
    expect(damageQuads(wall({ hp: 10, villageBuildingType: 'house' } as Partial<PlacedBuild>))).toEqual([]);
    expect(damageQuads(wall({ id: 'window', hp: 10 } as Partial<PlacedBuild>))).toEqual([]);
  });

  it('near the focus only, nearest first, capped per stage; the key ignores hp moves within a stage', () => {
    const many = Array.from({ length: 70 }, (_, i) => wall({ uid: `w${i}`, x: i * 0.5, hp: 50 }));
    const far = wall({ uid: 'far', x: 500, hp: 10 });
    const out = damageLayout([...many, far], { x: 0, z: 20 });
    expect(out.length).toBe(DAMAGE_MAX);
    expect(out.some((q) => q.uid === 'far')).toBe(false);
    expect(out[0]!.uid).toBe('w0');
    const k1 = damageKey([wall({ hp: 50 })], { x: 0, z: 20 });
    expect(damageKey([wall({ hp: 45 })], { x: 0, z: 20 })).toBe(k1);
    expect(damageKey([wall({ hp: 30 })], { x: 0, z: 20 })).not.toBe(k1);
    expect(damageKey([wall({ hp: 100 })], { x: 0, z: 20 })).toBe('');
  });
});
