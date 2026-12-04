import { describe,it,expect } from 'vitest';
import { terrainWeights,cellRandom,pointSegmentDistance,shadowSettings,PostGuard,fogTarget,lightTargets } from '../client/src/render/gfx/model';
describe('T-30 graphics direction',()=>{
  it('preserves normalized non-negative five-layer weights',()=>{for(let i=0;i<=20;i++){const w=terrainWeights(.5,.3,.1,.1,i/20);expect(w).toHaveLength(5);expect(w.every(x=>x>=0)).toBe(true);expect(w.reduce((a,b)=>a+b,0)).toBeCloseTo(1);}});
  it('stable cell placements and path masks',()=>{expect(cellRandom(-1,5,7)).toBe(cellRandom(-1,5,7));expect(cellRandom(-1,5,7)).not.toBe(cellRandom(-1,5,8));expect(pointSegmentDistance(2,3,0,0,5,0)).toBe(3);});
  it('shadow ladder',()=>{expect(shadowSettings('low',true).enabled).toBe(false);expect(shadowSettings('medium',false).size).toBe(1024);expect(shadowSettings('high',false).size).toBe(2048);});
  it('post guard disables slow render and mobile ineligible',()=>{const g=new PostGuard();expect(g.update(0,16,false)).toBe(false);let on=true;for(let i=0;i<150;i++)on=g.update(i*33,33,true);expect(on).toBe(false);g.fail(5000);expect(g.update(6000,16,true)).toBe(false);});
  it('weather depth and bounded lighting',()=>{expect(fogTarget('storm',0)).toBeGreaterThan(fogTarget('rain',0));expect(fogTarget('rain',0)).toBeGreaterThan(fogTarget('clear',0));expect(lightTargets(1,0).sun).toBeGreaterThan(lightTargets(0,1).sun);});
});
