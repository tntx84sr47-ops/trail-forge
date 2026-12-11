import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mealBowlOffset, mealSupportPose, waterDrawPose } from '../client/src/actors/npc-domestic';

describe('agent07 domestic contact math', () => {
  it('intersects the actual hand ellipsoid center ray at all age scales', () => {
    for(const scale of [.62,.92,1]) for(let i=0;i<=40;i++) for(let j=0;j<80;j++) {
      const a=i*Math.PI/40,b=j*Math.PI/40;
      const x=Math.sin(a)*Math.cos(b)/scale,y=Math.cos(a)/scale,z=Math.sin(a)*Math.sin(b)/scale;
      const h=mealBowlOffset(scale,x,y,z)+.014*scale;
      expect(h).toBeGreaterThanOrEqual(.0416*scale-1e-12);
      expect(h).toBeLessThanOrEqual(.0572*scale+1e-12);
      expect(Math.hypot(h*x/.0416,h*y/.0572,h*z/.0494)).toBeCloseTo(1,10);
    }
  });
  it('keeps support and water poses deterministic and within the authored limits', () => {
    for(const seed of [0,17,52,99]) for(let i=0;i<600;i++) {
      const t=i/30,p=mealSupportPose(t,seed),q=mealSupportPose(t+.001,seed);
      expect(mealSupportPose(t,seed)).toEqual(p);
      expect(p.shoulderX).toBeGreaterThanOrEqual(-.736);
      expect(p.shoulderX).toBeLessThanOrEqual(-.664);
      expect(p.elbowX).toBeGreaterThanOrEqual(-.886);
      expect(p.elbowX).toBeLessThanOrEqual(-.834);
      expect(Math.abs(p.shoulderX-q.shoulderX)).toBeLessThan(.001);
    }
    for(let i=0;i<720;i++) {
      const a=i*Math.PI/360,p=waterDrawPose(a),q=waterDrawPose(a+Math.PI*2);
      expect(p.torsoX).toBeGreaterThanOrEqual(.279);
      expect(p.torsoX).toBeLessThanOrEqual(.481);
      expect(p.elbowX).toBeGreaterThanOrEqual(-1.111);
      expect(p.elbowX).toBeLessThanOrEqual(-.349);
      expect(p.shoulderX).toBeCloseTo(q.shoulderX,10);
    }
  });
  it('uses a persistent hand marker and updates contact after joint writes', () => {
    const look=readFileSync('client/src/actors/npc-look.ts','utf8');
    const life=readFileSync('client/src/actors/npc-life.ts','utf8');
    expect(look).toContain("handCenter.name = 'npc-hand-center'");
    expect(look).toContain('mealHand: armL.handCenter');
    expect(life.indexOf('props.mealHand.getWorldPosition')).toBeGreaterThan(life.indexOf('j.armR.elbow.rotation.x = eRx'));
    expect(life).toContain('props.handInverse.copy(props.mealHand.matrixWorld).invert().multiply(m.matrixWorld)');
  });
});
