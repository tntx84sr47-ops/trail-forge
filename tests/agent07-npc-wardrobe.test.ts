import { describe, it, expect } from 'vitest';
import { costumeDrape, costumeShade } from '../client/src/render/gfx/npc-costume-surface';
import { villagerFarLookKey } from '../client/src/actors/npc-style';
import type { NpcState } from '../shared/types';

describe('agent 07 garment and distance identity', () => {
  it('keeps the drape shallow and symmetric across a torso', () => {
    for (let i = -40; i <= 40; i++) {
      const x = i / 100;
      for (const z of [-.2, .2]) {
        const d = costumeDrape(x, z);
        expect(Math.abs(d - z)).toBeLessThanOrEqual(.012000000001);
        expect(Math.abs(d)).toBeLessThanOrEqual(Math.abs(z));
        expect(costumeDrape(-x, z)).toBe(d);
      }
    }
    expect(costumeDrape(0, .2)).toBe(.2);
  });
  it('keeps vertex color modulation bounded, continuous and wear-dependent', () => {
    for (let ix = -20; ix <= 20; ix++) for (let iy = 8; iy <= 60; iy++) {
      const x = ix / 100, y = iy / 100;
      for (const z of [-.2, .2]) {
        const fresh = costumeShade(x, y, z, false);
        const worn = costumeShade(x, y, z, true);
        expect(fresh).toBeGreaterThanOrEqual(.79);
        expect(fresh).toBeLessThanOrEqual(1.07);
        expect(worn).toBeGreaterThanOrEqual(.79);
        expect(worn).toBeLessThanOrEqual(fresh);
        expect(Math.abs(worn - costumeShade(x + .0001, y, z, true))).toBeLessThan(.001);
      }
    }
  });
  it('never aliases distinct same-length identities, and tracks only baked task detail', () => {
    const n: Pick<NpcState, 'id' | 'role' | 'gender' | 'palette' | 'profession' | 'taskKind'> =
      { id: 'resident-01', role: 'trader', gender: 'f', palette: 2, profession: 'trader', taskKind: 'idle' };
    const key = villagerFarLookKey(n);
    expect(villagerFarLookKey({ ...n, id: 'resident-02' })).not.toBe(key);
    expect(villagerFarLookKey({ ...n, taskKind: 'trade' })).toBe(key);
    expect(villagerFarLookKey({ ...n, taskKind: 'build' })).not.toBe(key);
    expect(villagerFarLookKey({ ...n, gender: 'm' })).not.toBe(key);
    expect(villagerFarLookKey({ ...n, palette: 3 })).not.toBe(key);
    expect(villagerFarLookKey({ ...n, role: 'rancher' })).not.toBe(key);
    expect(villagerFarLookKey({ ...n, profession: 'porter' })).not.toBe(key);
  });
});
