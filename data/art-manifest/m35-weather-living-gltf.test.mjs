import test from "node:test";
import assert from "node:assert/strict";
import {buildWeatheredLivingGltf} from "./m35-weather-living-gltf.mjs";
import {buildLivingGroundGltf} from "./m35-living-ground-gltf.mjs";
test("weather study preserves geometry and single-state texture budget",()=>{
 const base=buildLivingGroundGltf(32,42).doc,docs=["fresh","aged","mossy","rain"].map(state=>buildWeatheredLivingGltf(32,42,state).doc);
 for(const [i,d] of docs.entries()){
  assert.deepEqual(d.buffers,base.buffers);assert.deepEqual(d.meshes,base.meshes);
  assert.deepEqual(d.accessors,base.accessors);assert.deepEqual(d.bufferViews,base.bufferViews);
  assert.deepEqual(d.textures,base.textures);assert.equal(d.images.length,6);
  assert.equal(d.materials.length,2);assert.equal(d.extras.weatherState,["fresh","aged","mossy","rain"][i]);
 }
 for(const j of [1,4])assert.equal(docs[2].images[j].uri,docs[3].images[j].uri);
 for(const j of [0,2,3,5])assert.notEqual(docs[2].images[j].uri,docs[3].images[j].uri);
 assert.throws(()=>buildWeatheredLivingGltf(32,42,"invalid"));
});
