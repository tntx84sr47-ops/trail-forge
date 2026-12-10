// QA-D REAL-1 P0: pinned scene rebuild disposal dispatch witness.
// Historical source contract, NOT a GPU memory leak measurement.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="c45d9d9b6b4b32408d2f43b293d89bcdea6e216c";
const src=execFileSync("git",["show",pin+":client/src/main.ts"],{encoding:"utf8"});
const code=src.slice(src.indexOf("function rebuildWorld()"),src.indexOf("function rebuildHero()"));
let created=[],removed=[],disposed=[],upgrades=0;
const make=(name,count=0)=>({name,count,geometry:{dispose(){disposed.push(name)}}});
const scene={add(...o){created.push(...o.map(x=>({name:x.name,count:x.count})))},remove(...o){removed.push(...o.map(x=>({name:x.name,count:x.count})))}};const game={state:{mapId:"moontrail",quality:"high"}};
const rebuild=new Function("scene","game","make","upgradeForest",`const sky={sun:{}},isSoftware=false,builds={group:{}};let colliders,mapEpoch="moontrail-high";const createTerrain=()=>make("terrain"),createWater=()=>make("water"),createGrass=(g,n)=>make("grass",n),createTrees=(g,n)=>make("trees",n),createReeds=(g,n)=>make("reeds",n),createUndergrowth=()=>make("undergrowth"),createCampProps=()=>make("camp"),applyGrassArt=()=>{},applyQuality=()=>{};let terrain=createTerrain(),water=createWater(),grass=createGrass(game,85000),trees=createTrees(game,80),reeds=createReeds(game,700),undergrowth=createUndergrowth(),camp=createCampProps();const treeColliderRoot=()=>trees;\n${code}\nreturn rebuildWorld`)(scene,game,make,()=>upgrades++);
for(const tier of ["medium","low","high"]){game.state.quality=tier;rebuild()}
const removedGrassMatrixBytes=removed.filter(x=>x.name==="grass").reduce((s,x)=>s+x.count*64,0);
assert.equal(removed.length,21);assert.equal(created.length,21);assert.deepEqual(disposed,["terrain","terrain","terrain"]);assert.equal(upgrades,3);assert.equal(removedGrassMatrixBytes,7872000);
console.log(JSON.stringify({pin,removed,created,disposed,upgrades,removedGrassMatrixBytes,scope:"mock scene dispatch; not Three or GPU allocation"},null,2));
