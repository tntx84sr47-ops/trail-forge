import {describe,it,expect} from 'vitest';
import {createHeightContext} from '../shared/terrain.ts';
import {repairV2Lake} from '../shared/lake-profile.ts';
describe('candidate lake bed (explicit opt-in, no save migration)',()=>{
 for(const map of ['moontrail','florida'] as const)it(map+' core stays wet across 24 seeds; land and water datum unchanged',()=>{
  for(const seed of [...Array.from({length:20},(_,i)=>i+1),42,91,2026,9999]){
   const base=createHeightContext(seed,map,2),g=repairV2Lake(base,seed);
   expect(g.waterLevel).toBe(base.waterLevel);expect(g.camp).toEqual(base.camp);
   expect(g.waterLevel-g.heightAt(g.lake.x,g.lake.z)).toBeGreaterThan(4.6);
   for(let x=-60;x<=60;x+=4)for(let z=-60;z<=60;z+=4)if(Math.hypot(x,z)<=60)expect(g.waterLevel-g.heightAt(g.lake.x+x,g.lake.z+z)).toBeGreaterThanOrEqual(1.4);
   for(let a=0;a<Math.PI*2;a+=Math.PI/16)for(const r of [94,100,120]){
    const x=g.lake.x+Math.cos(a)*r,z=g.lake.z+Math.sin(a)*r;expect(g.heightAt(x,z)).toBe(base.heightAt(x,z));
   }
  }
 });
});
