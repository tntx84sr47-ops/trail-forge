import assert from 'node:assert/strict';
import {shadowResolution,textureArrayBytes,budgetSnapshot} from '../src/render/gfx/hero-review-budget.mjs';
assert.equal(shadowResolution('economy'),512);assert.equal(shadowResolution('balanced'),1024);assert.equal(shadowResolution('native'),1024);
assert.equal(textureArrayBytes(256,4),3145728);assert.equal(textureArrayBytes(256,2),1572864);
let n=0;for(const width of [390,440,844,956])for(const height of [390,440,844,956])for(const ratio of [1,2,3]){
 const a=budgetSnapshot({calls:120,triangles:123456,geometries:75,textures:16,width:width*ratio,height:height*ratio,shadowSize:1024});
 assert.equal(a.pixels,width*height*ratio*ratio);assert.equal(a.calls,120);n++;
}
assert.deepEqual(budgetSnapshot({calls:NaN,triangles:-1,geometries:Infinity,textures:0,width:0,height:0,shadowSize:undefined}),{calls:0,triangles:0,geometries:0,textures:0,pixels:0,shadowSize:0});
console.log({n,oldTextileBytes:textureArrayBytes(256,4),newTextileBytes:textureArrayBytes(256,2)});
