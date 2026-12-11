import assert from 'node:assert/strict';
import {WAIST,waistRings,tuckedFoldMask} from '../src/render/gfx/hero-waist-fit.mjs';
let states=0,minGap=Infinity;
for(let i=0;i<=100;i++){
 const r=waistRings(i/100);
 assert.ok(WAIST.beltBottom<WAIST.shirtBottom&&WAIST.shirtBottom<WAIST.trouserTop&&WAIST.trouserTop<WAIST.beltTop);
 // At the shared junction, the belt's smallest authored radius is outside
 // all shirt and upper trousers control rings. Not a mesh collision test.
 for(const b of r.belt)for(const s of [...r.shirt,...r.trousers])for(const k of [1,2]){
  const d=b[k]-s[k];minGap=Math.min(minGap,d);assert.ok(d>.009-1e-12);states++;
 }
}
for(let i=-100;i<=125;i++)assert.equal(tuckedFoldMask(i/1000),0);
assert.equal(tuckedFoldMask(.225),1);
console.log({states,minGap});
