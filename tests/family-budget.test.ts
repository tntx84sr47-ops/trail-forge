import {describe,it,expect} from 'vitest';
import {testFamilyBudget,planFamilyPrimitive} from '../client/src/render/gfx/family-budget.mjs';
describe('family geometry budget',()=>{
 it('preserves shape parameters, never upsamples and is idempotent',()=>{expect(testFamilyBudget().checks).toBe(8879);});
 it('does not change unknown or invalid geometry',()=>{expect(planFamilyPrimitive('Other',{})).toBeNull();expect(planFamilyPrimitive('SphereGeometry',{radius:0,widthSegments:48,heightSegments:32})).toBeNull();});
});

import {testBatchBudget} from '../client/src/render/gfx/family-batch-budget.mjs';
describe('indexed family batching budget',()=>{it('bounds attributes, topology and memory',()=>expect(testBatchBudget().checks).toBe(1507));});
