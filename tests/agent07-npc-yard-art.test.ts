import { describe, it, expect } from 'vitest';
import { yardArt, yardTriangleBound, type YardKind } from '../client/src/actors/npc-yard-art';
import { villagerYardProp, villagerWork, villagerToolNow } from '../client/src/actors/npc-style';
import type { NpcState } from '../shared/types';

describe('agent07 local craft worksite', () => {
  it('uses deterministic bounded geometry for each distinct craft', () => {
    const keys: YardKind[] = ['tree','stone','fiber'];
    const signatures = new Set<string>();
    for(const key of keys){
      const parts=yardArt(key);
      expect(yardArt(key)).toEqual(parts);
      expect(parts.length).toBeGreaterThanOrEqual(12);
      expect(parts.length).toBeLessThanOrEqual(24);
      expect(parts.reduce((n,p)=>n+yardTriangleBound(p),0)).toBeLessThanOrEqual(1200);
      for(const part of parts){
        expect(part.color).toMatch(/^#[0-9a-f]{6}$/);
        expect(part.at.every(Number.isFinite)).toBe(true);
        expect(Math.abs(part.at[0])).toBeLessThanOrEqual(.5);
        expect(part.at[1]).toBeGreaterThanOrEqual(0);
        expect(part.at[1]).toBeLessThanOrEqual(.8);
        expect(Math.abs(part.at[2])).toBeLessThanOrEqual(.4);
        expect((part.rotation??[]).every(Number.isFinite)).toBe(true);
      }
      signatures.add(JSON.stringify(parts));
    }
    expect(signatures.size).toBe(3);
  });
  it('selects actual canonical yard resources and suppresses non-arrived worksite props', () => {
    const cases = [['tree','axe'],['stone','pick'],['fiber','sickle']] as const;
    for(const [kind,tool] of cases){
      const n = { anim:'work', taskKind:'yard', profession:'porter', taskTargetId:'yard:'+kind } as const;
      expect(villagerYardProp(n)).toBe(kind);
      expect(villagerWork(n)).toBe(tool);
      expect(villagerToolNow(n)).toBe(tool);
      expect(villagerYardProp({...n,anim:'idle'})).toBe(kind);
      expect(villagerToolNow({...n,anim:'idle'})).toBeNull();
      for(const anim of ['walk','fight','build'] as const)expect(villagerYardProp({...n,anim})).toBeNull();
      expect(villagerYardProp({...n,taskKind:'harvest'})).toBeNull();
    }
    for(const taskTargetId of ['shore','yard:unknown','yard:',null]){
      const n: Pick<NpcState,'anim'|'taskKind'|'taskTargetId'>={anim:'work',taskKind:'yard',taskTargetId};
      expect(villagerYardProp(n)).toBeNull();
    }
  });
});
