import test from "node:test";
import assert from "node:assert/strict";
import {WEATHER_FAMILIES,WEATHER_STATES,weatherField,bakeWeatherMaterial} from "./m35-weather-material.mjs";
test("periodic bark and stone fields preserve seam continuity",()=>{
 for(const kind of ["bark","stone"])for(const s of Object.values(WEATHER_STATES))for(let i=0;i<80;i++){
  const u=i*.047,v=i*.031,a=weatherField(kind,u,v,s);
  for(const b of [weatherField(kind,u+1,v,s),weatherField(kind,u,v+1,s)]){
   for(const k of ["height","rough","ao","growth","damage"])assert.ok(Math.abs(a[k]-b[k])<1e-11);
   assert.ok(a.base.every((x,j)=>Math.abs(x-b.base[j])<1e-11));
  }
 }
});
test("rain preserves relief and darkens dry counterparts; every map is valid",()=>{
 for(const kind of WEATHER_FAMILIES)for(const seed of [42,73])for(const size of [32,64]){
  const maps=Object.values(WEATHER_STATES).map(s=>bakeWeatherMaterial(kind,size,s,seed));
  const [fresh,aged,moss,rain]=maps;
  assert.deepEqual(moss.normal,rain.normal);assert.notDeepEqual(fresh.normal,aged.normal);
  assert.deepEqual(maps[0],bakeWeatherMaterial(kind,size,WEATHER_STATES.fresh,seed));
  assert.equal(fresh.mossCoverage,0);assert.equal(aged.mossCoverage,0);
  if(kind==="leaf"){assert.equal(moss.mossCoverage,0);assert.deepEqual(aged.albedo,moss.albedo);}
  else{assert.ok(moss.mossCoverage>0&&moss.mossCoverage<.9);assert.notDeepEqual(aged.albedo,moss.albedo);}
  for(let i=0;i<rain.albedo.length;i+=4){
   assert.ok(rain.orm[i+1]<=moss.orm[i+1]);for(let c=0;c<3;c++)assert.ok(rain.albedo[i+c]<=moss.albedo[i+c]);
   for(const m of maps){assert.equal(m.orm[i+2],0);assert.equal(m.albedo[i+3],255);assert.equal(m.orm[i+3],255);assert.equal(m.normal[i+3],255);
    const n=[0,1,2].map(c=>m.normal[i+c]/255*2-1);assert.ok(Math.abs(Math.hypot(...n)-1)<.007);assert.ok(n[2]>0);}
  }
 }
});
test("reject invalid weather state and dimensions",()=>{
 for(const args of [["stone",31,WEATHER_STATES.fresh],["bad",64,WEATHER_STATES.fresh],["leaf",64,{age:1,wet:-1,moss:0}],["bark",64,{age:0,wet:0,moss:NaN}]])assert.throws(()=>bakeWeatherMaterial(...args));
});
