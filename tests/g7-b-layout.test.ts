import {describe,it,expect} from 'vitest';
import {labCells} from '../client/src/mobs/mob-lab-layout';
import {TOUCHED,faunaPoint,faunaEyes,isTouched,touchedHeight} from '../client/src/mobs/touched-model';
import {MOB_IDS,recipe} from '../client/src/mobs/recipes';
describe('G7 B fauna reuse and mobile grid',()=>{
 it('all seven aliases use actual fauna keys and preserve attack metadata',()=>{
  expect(MOB_IDS.filter(isTouched)).toEqual(Object.keys(TOUCHED));
  for(const id of MOB_IDS.filter(isTouched)){expect(recipe(id).reuse).toBe(TOUCHED[id]);expect(faunaEyes(id)).toHaveLength(2);expect(recipe(id).telegraph.radius).toBe(1.6);expect(recipe(id).telegraph.length).toBe(2.5);}
  expect(faunaPoint('touched_wolf',1,2,3)).toEqual([1,2,3]);
  expect(faunaPoint('touched_eel',1,0,0)[0]).toBeGreaterThan(faunaPoint('touched_pike',1,0,0)[0]);
  expect(touchedHeight('touched_eel',.52)).toBeLessThan(.52);
 });
 it('labels and model areas are disjoint at phone sizes and for stress rows',()=>{
  for(const [w,h] of [[956,260],[874,230],[667,210],[440,650],[320,180]] as const)for(const count of [1,20,22]){
   const cells=labCells(count,w,h);expect(cells).toHaveLength(count);
   for(const c of cells){expect(c.x-c.width/2).toBeGreaterThanOrEqual(-.001);expect(c.x+c.width/2).toBeLessThanOrEqual(w+.001);expect(c.labelY+14).toBeLessThanOrEqual(h+.001);expect(c.y+3+c.modelHeight).toBeLessThan(c.labelY);}
   for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i]!,b=cells[j]!;expect(Math.abs(a.x-b.x)>=(a.width+b.width)/2-.001||Math.abs(a.y-b.y)>=(a.height+b.height)/2-.001).toBe(true);}
  }
 });
});
