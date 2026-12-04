import {describe,it,expect} from 'vitest';
import {testFamilyBudget,planFamilyPrimitive} from '../client/src/render/gfx/family-budget.mjs';
describe('family geometry budget',()=>{
 it('preserves shape parameters, never upsamples and is idempotent',()=>{expect(testFamilyBudget().checks).toBe(8879);});
 it('does not change unknown or invalid geometry',()=>{expect(planFamilyPrimitive('Other',{})).toBeNull();expect(planFamilyPrimitive('SphereGeometry',{radius:0,widthSegments:48,heightSegments:32})).toBeNull();});
});
