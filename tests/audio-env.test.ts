import {describe,it,expect} from 'vitest';
import {environmentAt,environmentMix,clientSurface} from '../client/src/audio/env';
import {StrideClock,gaitFor,gaitGain,stepSound} from '../client/src/audio/steps';
describe('A1 environment and animation steps',()=>{
  const p={x:0,y:1,z:0},trees=Array.from({length:5},(_,i)=>({x:i,z:3,kind:'tree',hp:5}));
  it('classifies field, forest, water and roof',()=>{
    expect(environmentAt(p,[],[],false)).toBe('field');expect(environmentAt(p,[],trees,false)).toBe('forest');expect(environmentAt(p,[],trees,true)).toBe('water');
    expect(environmentAt(p,[{x:0,y:2.2,z:0,id:'roof',mat:'wood'}],trees,true)).toBe('inside');
    expect(environmentAt(p,[{x:0,y:2.2,z:0,id:'roof',mat:'wood',stage:'frame'}],[],false)).toBe('field');
    expect(environmentMix('inside',true).reverb).toBe(0);expect(environmentMix('forest',false).echo).toBeGreaterThan(0);
  });
  it('selects client-only mud and other surfaces',()=>{
    const b={x:0,z:0,inWater:false,height:10,waterLevel:2,slope:0,weather:'clear',builds:[]};
    expect(clientSurface(b)).toBe('grass');expect(clientSurface({...b,height:2.5})).toBe('sand');expect(clientSurface({...b,height:2.5,weather:'rain'})).toBe('mud');
    expect(clientSurface({...b,slope:.7})).toBe('stone');expect(clientSurface({...b,inWater:true})).toBe('water');expect(clientSurface({...b,builds:[{id:'foundation',mat:'wood',x:0,z:0}]})).toBe('wood');
  });
  it('steps follow phase crossings; faster phase gives faster steps',()=>{
    const count=(rate:number)=>{const clock=new StrideClock();let n=0;for(let i=0;i<100;i++)if(clock.tick({phase:i*.02*rate,speed:2,anim:'walk'},'walk',.02,2))n++;return n;};
    expect(count(10)).toBeGreaterThan(count(5));expect(gaitFor('idle',false,false,false,0)).toBe('idle');expect(gaitFor('run',false,false,false,4)).toBe('run');
    expect(gaitGain('crouch','trail_boots')).toBeLessThan(gaitGain('run','trail_boots'));expect(stepSound('mud','horse')).toBe('hoof-mud');
  });
});
