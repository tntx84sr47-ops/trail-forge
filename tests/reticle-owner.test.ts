import {describe,it,expect} from 'vitest';
import {reticleMode,headBlocksReticle} from '../client/src/render/gfx/reticle-model';
describe('owner compact reticle',()=>{
 it('no head dot in traversal, harvesting, lasso or other non-projectile tools',()=>{
  for(const tool of [null,'axe','pick','sickle','hammer','lasso','sling'])for(const ads of [false,true])
   expect(reticleMode(tool,ads,false,false)).toEqual({dot:false,ring:false,trajectory:false});
 });
 it('shows only tiny dot from hip, adds ring and trajectory in ADS, hides behind UI or on the hero',()=>{
  for(const tool of ['dart_rifle','net_gun']){
   expect(reticleMode(tool,false,false,false)).toEqual({dot:true,ring:false,trajectory:false});
   expect(reticleMode(tool,true,false,false)).toEqual({dot:true,ring:true,trajectory:true});
   expect(reticleMode(tool,true,true,false).dot).toBe(false);
   expect(reticleMode(tool,true,false,true).dot).toBe(false);
  }
 });
 it('head obstruction test uses projected head size, not an arbitrary aim offset',()=>{
  const pt=(left:number,top:number,inFront=true)=>({left,top,inFront});
  expect(headBlocksReticle(pt(478,220),pt(478,204),956,440)).toBe(true);
  expect(headBlocksReticle(pt(458,220),pt(458,195),956,440)).toBe(true);
  expect(headBlocksReticle(pt(410,220),pt(410,195),956,440)).toBe(false);
  expect(headBlocksReticle(pt(478,220,false),pt(478,200),956,440)).toBe(false);
 });
});
