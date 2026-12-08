/** Run from repository root: node client/src/render/gfx/surface-art-check.mjs */
import {MATERIALS,bakeSurface,weatherResponse} from './surface-art-data.mjs';
import assert from 'node:assert/strict';
let checks=0;
function check(ok,msg){checks++;assert.ok(ok,msg);}
for(const kind of Object.keys(MATERIALS)){
 for(const age of [0,.5,1]){
  const a=bakeSurface(kind,64,42,age),b=bakeSurface(kind,64,42,age);
  check(a.albedo.every((n,i)=>n===b.albedo[i]),kind+' deterministic colour');
  check(a.normal.every((n,i)=>n===b.normal[i]),kind+' deterministic normal');
  check(a.albedo.length===16384&&a.normal.length===16384&&a.orm.length===16384,kind+' tile size');
  check(a.normal.every((n,i)=>i%4!==2||n>=127),kind+' upper hemisphere normal');
  check(a.orm.every((n,i)=>i%4!==3||n===255),kind+' opaque alpha');
 }
 const dry=weatherResponse(kind,0),wet=weatherResponse(kind,1);
 check(wet.roughness<=dry.roughness,kind+' wet roughness');
 check(wet.brightness<1,kind+' wet colour');
 check(wet.normalStrength<dry.normalStrength,kind+' wet relief');
 const a=bakeSurface(kind,32,42,0),b=bakeSurface(kind,32,42,1);
 check(a.albedo.some((n,i)=>n!==b.albedo[i]),kind+' weathered variant');
}
console.log('surface-art:',checks,'assertions passed');
