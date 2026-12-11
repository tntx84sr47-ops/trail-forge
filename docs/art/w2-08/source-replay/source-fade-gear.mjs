import './source-hooks.mjs';
import assert from 'node:assert/strict';
const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');
const {defaultHeroLook}=await import('./shared/hero-look.ts');
const {attachHeroArt,syncHeroArt,releaseHeroArt}=await import('./client/src/actors/hero-art-live.ts');
const {setArtLite}=await import('./client/src/actors/art-lite.ts');
const {setActorCameraFade,clearActorCameraFade}=await import('./client/src/render/gfx/companion-camera-fade.ts');
const {shapedToolMesh}=await import('./client/src/actors/tool-meshes.ts');
const meshes=root=>{let a=[];root.traverse(o=>{if(o.isMesh)a.push(o)});return a};
const slots=['gear-hat','gear-vest','gear-pants','gear-glove-l','gear-glove-r','gear-boot-l','gear-boot-r','gear-bag'];
const loadouts=[{head:'cloth_hat',chest:'hide_vest',legs:'hide_pants',hands:'leather_gloves',feet:'trail_boots',bag:'ranger_bag'},{head:'field_hat',chest:'canvas_coat',hands:'work_gloves',feet:'waxed_boots',bag:'canvas_pack'},{}];
const tools=['axe','hammer','pick','needle',null];
const toolRes=new Set();for(const id of [...tools,'lantern'])if(id){for(const m of meshes(shapedToolMesh(id))){toolRes.add(m.geometry);toolRes.add(m.material)}}
const events=new WeakMap(),seen=new WeakSet();function watch(v){if(!seen.has(v)){seen.add(v);v.addEventListener('dispose',()=>events.set(v,(events.get(v)??0)+1))}}const count=v=>events.get(v)??0;for(const v of toolRes)watch(v);
const state=m=>[m.opacity,m.transparent,m.depthWrite,m.alphaTest,m.color?.getHex()??null];
const rows=[];
for(const mode of ['legacy','preview'])for(const lite of [false,true])for(const [name,over] of [['default',{}],['female',{gender:'female',top:'vest'}],['long',{top:'long',hairStyle:'bun'}]]){
 globalThis.location={search:mode==='preview'?'?heroart=1':''};setArtLite(lite);const look={...defaultHeroLook(),...over},r=attachHeroArt(createHeroAdult(look),look),other=createHeroAdult(look);
 const original=new Map();const copies=new Set();let retiredGeom=0,removedMeshes=0,checks=0;const originals=new Set();const peerMaterials=new Map();other.wearGear(loadouts[0]);other.holdTool('axe');other.holdOffhand('lantern');for(const m of meshes(other.root)){peerMaterials.set(m,{mat:m.material,props:state(m.material)});watch(m.material)}
 function capture(){for(const m of meshes(r.root)){if(!original.has(m)){original.set(m,{mat:m.material,props:state(m.material)});watch(m.material);originals.add(m.material)}}}
 function fade(f){setActorCameraFade(r.root,f);for(const m of meshes(r.root)){const o=original.get(m);assert.ok(o);assert.notEqual(m.material,o.mat);assert.deepEqual(state(o.mat),o.props);assert.ok(Math.abs(m.material.opacity-o.props[0]*f)<1e-10);assert.equal(m.material.depthWrite,false);assert.equal(m.material.transparent,true);copies.add(m.material);watch(m.material);checks++}for(const [m,o] of peerMaterials){assert.equal(m.material,o.mat);assert.deepEqual(state(m.material),o.props);}}
 r.wearGear(loadouts[0]);r.holdTool('axe');r.holdOffhand('lantern');capture();fade(.45);
 for(let i=0;i<12;i++){
  const before=meshes(r.root);const gearBefore=slots.flatMap(s=>meshes(r.root.getObjectByName(s)));const oldGeom=new Set(gearBefore.map(m=>m.geometry));const prior=new Map([...oldGeom].map(g=>{watch(g);return [g,count(g)]}));
  r.wearGear(loadouts[(i+1)%3],{head:i%5,hands:i%5,bag:i%5});r.holdTool(tools[i%tools.length]);r.holdOffhand(i%2?'lantern':null);r.update(1/60);syncHeroArt(r,1/60);
  const now=new Set(meshes(r.root));for(const g of oldGeom){assert.equal(count(g)-prior.get(g),1);retiredGeom++}
  for(const m of before)if(!now.has(m))removedMeshes++;
  capture();fade(i%2?.1:.28);
  for(const m of before)if(!now.has(m)){assert.equal(m.material,original.get(m).mat);assert.deepEqual(state(m.material),original.get(m).props)}
  for(const mat of originals)assert.equal(count(mat),0);
  for(const v of toolRes)assert.equal(count(v),0);
 }
 clearActorCameraFade(r.root);for(const m of meshes(r.root)){assert.equal(m.material,original.get(m).mat);assert.deepEqual(state(m.material),original.get(m).props)}for(const mat of copies)assert.equal(count(mat),1);
 rows.push({mode,lite,name,swaps:12,retiredGeom,removedMeshes,checks,fadeCopies:copies.size,sourceMaterials:originals.size});
 // Shared materials and cached tool prototypes belong to another owner; do not dispose in this regression.
 r.holdTool(null);r.holdOffhand(null);releaseHeroArt(r);other.holdTool(null);other.holdOffhand(null);
 // Do not carry earlier disposal events into later fixtures on shared maps.
}
console.log(JSON.stringify({rows,total:Object.fromEntries(['swaps','retiredGeom','removedMeshes','checks','fadeCopies','sourceMaterials'].map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]))},null,2));
