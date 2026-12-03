import {describe,it,expect} from 'vitest';
import {REGION_IDS,PROFILES,RegionStateModel,natureGain,layerBudget,CLEAR_SECONDS} from '../client/src/g6/region-model';
const make=()=>{const m=new RegionStateModel();m.configure('moontrail',[{id:'lake',mapId:'moontrail',x:0,z:0,radius:100,lanternX:0,lanternZ:0}]);return m;};
describe('G6 region visual state',()=>{
 it('has seven unique profiles',()=>{expect(REGION_IDS.length).toBe(7);expect(new Set(REGION_IDS.map(x=>PROFILES[x].decor)).size).toBe(7);});
 it('unconfigured/unsupplied state is neutral',()=>{expect(make().sample(0,0).murk).toBe(0);});
 it('wave clears near then far; endpoints exact',()=>{const m=make();m.setRegionState('lake','murk');expect(m.sample(0,0).murk).toBe(1);m.setRegionState('lake','clearing',.5);expect(m.sample(0,0).clear).toBe(1);expect(m.sample(80,0).clear).toBe(0);m.setRegionState('lake','clearing',1);expect(m.sample(80,0).clear).toBe(1);});
 it('server progress does not advance locally',()=>{const m=make();m.setRegionState('lake','clearing',.2);m.update(10);expect(m.status('lake')?.progress).toBe(.2);});
 it('18s presentation mode and reset',()=>{const m=make();m.setRegionState('lake','clearing');for(let i=0;i<Math.ceil(CLEAR_SECONDS*60)+1;i++)m.update(1/60);expect(m.status('lake')?.state).toBe('clear');m.reset();expect(m.sample(0,0).id).toBe(null);});
 it('does not leak to other map or outside boundary',()=>{const m=make();m.setRegionState('lake','murk');expect(m.sample(101,0).id).toBe(null);m.configure('florida',m.definitions);expect(m.sample(0,0).id).toBe(null);});
 it('no regression in wildlife or budgets outside a region',()=>{expect(natureGain(0,'birds')).toBe(1);expect(natureGain(1,'birds')).toBeCloseTo(.04);expect(natureGain(1,'rain')).toBe(1);expect(layerBudget(146,0,false)).toBe(0);expect(layerBudget(145,2,false)).toBe(2);expect(layerBudget(120,0,true)).toBe(1);});
});
