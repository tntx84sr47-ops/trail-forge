import {describe,it,expect} from 'vitest';
import {cellRandom,groundCoverCells} from '../client/src/render/gfx/model';

describe('T30 bounded ground cover distribution',()=>{
 it('is deterministic, stable for overlapping world cells, and independent of scan direction',()=>{
  const a=groundCoverCells(6,6,22,42),b=groundCoverCells(18,6,22,42);
  expect(a).toEqual(groundCoverCells(6,6,22,42));
  const ranks=new Map(a.map(c=>[c.ix+':'+c.iz,c.rank]));
  const overlap=b.filter(c=>ranks.has(c.ix+':'+c.iz));
  expect(overlap.length).toBeGreaterThan(0);
  expect(overlap.every(c=>ranks.get(c.ix+':'+c.iz)===c.rank)).toBe(true);
 });
 it('hits the existing caps without empty quadrants on 48 flat unmasked disks',()=>{
  for(const [radius,cap,slots] of [[35,4800,8],[48,8000,12]] as const)
   for(const seed of [1,2,42,123,987654321,0x7fffffff])
    for(const [cx,cz] of [[0,0],[-27,13],[53,-12],[77,77]]){
     const mx=cx!*12+6,mz=cz!*12+6,span=Math.ceil((radius+9)/2);
     const q=[0,0,0,0];let n=0;
     for(const {ix,iz} of groundCoverCells(mx,mz,span,seed)){
      if(n>=cap)break;
      for(let k=0;k<slots&&n<cap;k++){
       const x=(ix+cellRandom(ix,iz,k*7,seed))*2,z=(iz+cellRandom(ix,iz,k*7+1,seed))*2;
       if(Math.hypot(x-mx,z-mz)>radius)continue;
       const i=(x>=mx?2:0)+(z>=mz?1:0);q[i]=q[i]!+1;n++;
      }
     }
     expect(n).toBe(cap);
     expect(q.every(v=>v/n>.16&&v/n<.34)).toBe(true);
    }
 });
});
