import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { midCandidate, midPose, easeMid } from '../client/src/actors/npc-mid-motion';

describe('agent07 experimental mid tier',()=>{
  it('reuses at most one existing far slot with admission hysteresis and pressure gate',()=>{
    const items=[{id:'b',d:10},{id:'a',d:10},{id:'c',d:19}];
    expect(midCandidate(items,null,true,0)).toBe('a');
    expect(midCandidate(items,'c',true,0)).toBe('c');
    expect(midCandidate(items,'missing',true,0)).toBe('a');
    expect(midCandidate([{id:'c',d:24.1}], 'c',true,0)).toBeNull();
    expect(midCandidate([{id:'c',d:18.1}],null,true,0)).toBeNull();
    for(const pressure of [1,2,3])expect(midCandidate(items,'a',true,pressure)).toBeNull();
    expect(midCandidate(items,'a',false,0)).toBeNull();
    expect(midCandidate([],null,true,0)).toBeNull();
  });
  it('keeps walk limbs symmetric and neutral during work, cargo and combat',()=>{
    for(const scale of [.62,.92,1])for(const seed of [0,.1,.35,.71,.99])for(let i=0;i<600;i++){
      const t=i/60,p=midPose('walk',false,t,seed,scale);
      expect(p.hipL+p.hipR).toBeCloseTo(0,12);
      expect(p.armL+p.armR).toBeCloseTo(0,12);
      expect(Math.abs(p.hipL)).toBeLessThanOrEqual(.32*scale+1e-12);
      expect(p.kneeL).toBeGreaterThanOrEqual(0);
      expect(p.kneeR).toBeGreaterThanOrEqual(0);
      expect(p.kneeL*p.kneeR).toBe(0);
      for(const v of Object.values(p))expect(Number.isFinite(v)).toBe(true);
    }
    for(const anim of ['work','fight','build','walk']) {
      const p=midPose(anim,anim==='walk',1,.5,1);
      expect(Object.values(p).every(v=>v===0)).toBe(true);
    }
    let cur=.3;
    for(let i=0;i<120;i++){
      const next=easeMid(cur,0,1/60);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThanOrEqual(cur);
      cur=next;
    }
    expect(cur).toBeLessThan(1e-9);
  });
  it('defaults off, accepts a single layer-zero mesh and remembers rejection',()=>{
    const src=readFileSync('client/src/actors/npc-look.ts','utf8');
    expect(src).toContain("get('npcmid') === '1'");
    expect(src).toContain('batch && visibleMeshes === 1');
    expect(src).toContain('mesh.userData.midAttempt = mid');
    expect(src).toContain('midCandidate(pick, st.midId');
    expect(src).toContain('releaseFarRepresentation(m)');
  });
});
