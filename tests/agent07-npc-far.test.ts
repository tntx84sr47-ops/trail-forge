import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { farWalkCue, villagerFarLookKey } from '../client/src/actors/npc-style';

describe('agent07 distant residents',()=>{
  it('eases walk cue into and out of motion without exceeding the previous bob budget',()=>{
    for(const scale of [.62,.92,1])for(const seed of [0,.1,.35,.71,.99]){
      let prev=0;
      for(let i=0;i<600;i++){
        const walking=i<300;
        const next=farWalkCue(prev,walking,i/60,seed,1/60,scale);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThanOrEqual(.045*scale+1e-10);
        expect(Math.abs(next-prev)).toBeLessThan(.009);
        if(!walking)expect(next).toBeLessThanOrEqual(prev);
        prev=next;
      }
      expect(prev).toBeLessThan(1e-9);
    }
    expect(farWalkCue(.02,true,1,.4,0,1)).toBe(.02);
    expect(farWalkCue(.02,true,1,.4,-1,1)).toBe(.02);
  });
  it('refreshes far geometry when appearance changes, but not when locomotion changes',()=>{
    const n={id:'a',role:'child',gender:'f',palette:1,profession:'child',taskKind:'idle'} as const;
    const key=villagerFarLookKey(n);
    expect(villagerFarLookKey({...n,role:'migrant',profession:'farmer'})).not.toBe(key);
    expect(villagerFarLookKey({...n,palette:2})).not.toBe(key);
    expect(villagerFarLookKey({...n,taskKind:'build'})).not.toBe(key);
    expect(villagerFarLookKey({...n,taskKind:'child_play'})).toBe(key);
  });
  it('uses rest-only construction before allocating active props or poser',()=>{
    const src=readFileSync('client/src/actors/npc-look.ts','utf8');
    expect(src).toContain("createVillager(n, true, 'far')");
    expect(src).toContain("createVillager(n, true, 'mid')");
    const early=src.indexOf('if (restOnly)');
    expect(early).toBeGreaterThan(src.indexOf('const armR = mkArm(1)'));
    expect(early).toBeLessThan(src.indexOf('const toolKind = npcTool(n)'));
    expect(early).toBeLessThan(src.indexOf('const bowl = domesticGroundProp'));
    expect(early).toBeLessThan(src.indexOf('g.userData.poser = new Poser'));
    expect(src).toContain('m.userData.farLookKey !== key');
  });
});
