import {describe,it,expect} from 'vitest';
import {advancePhase,buildGroundHeight,contactsBetween,footAt,gaitForSpeed,poseHz,solveLeg,stepLength} from '../client/src/actors/locomotion';
describe('G2 locomotion',()=>{
 it('chooses monotonic gait by actual speed',()=>{expect([0,1,3,6].map(gaitForSpeed)).toEqual(['idle','walk','run','sprint']);});
 it('reconstructs reachable ankle positions',()=>{for(const z of [-.25,0,.25])for(const y of [.45,.65,.72]){const p=solveLeg(z,y,.4,.4);expect(p.clamped).toBe(false);expect(-.4*Math.sin(p.hip)-.4*Math.sin(p.hip+p.knee)).toBeCloseTo(z,6);expect(.4*Math.cos(p.hip)+.4*Math.cos(p.hip+p.knee)).toBeCloseTo(y,6);}});
 it('clamps unreachable and degenerate targets',()=>{for(const [z,y] of [[0,0],[2,2],[0,-2]]){const p=solveLeg(z,y,.4,.4);expect(p.clamped).toBe(true);expect(Number.isFinite(p.hip+p.knee+p.foot)).toBe(true);}});
 it('advances phase by distance independent of dt; no double crossings',()=>{for(const speed of [1,3,6]){const length=stepLength(speed);let phase=0,n=0;for(let i=0;i<600;i++){const q=advancePhase(phase,speed/120,length);const count=contactsBetween(phase,q);expect(count).toBeLessThanOrEqual(1);n+=count;phase=q;}expect(n).toBe(Math.floor(phase/Math.PI));expect(n/(speed*5)).toBeGreaterThan(.8);expect(n/(speed*5)).toBeLessThan(3);}});
 it('foot contacts agree with audio half-phase boundaries',()=>{const f={forward:0,lift:0,stance:false};expect(footAt(f,0,.5,2).stance).toBe(true);expect(f.lift).toBe(0);expect(footAt(f,Math.PI,.5,2).stance).toBe(false);expect(f.lift).toBeCloseTo(0);expect(footAt(f,1.5*Math.PI,.5,2).lift).toBeGreaterThan(.05);});
 it('matches G3 five stair treads and foundation height',()=>{expect(buildGroundHeight('foundation',0)).toBe(.25);for(let i=0;i<5;i++)expect(buildGroundHeight('stairs',-.8+i*.4)).toBeCloseTo(.24*(i+1),8);});
 it('uses distance LOD',()=>{expect([10,31,61].map(poseHz)).toEqual([Infinity,15,0]);});
});
