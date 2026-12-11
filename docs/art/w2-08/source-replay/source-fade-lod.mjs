import './source-hooks.mjs';
import assert from 'node:assert/strict';
const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');
const {defaultHeroLook}=await import('./shared/hero-look.ts');
const {attachHeroArt,syncHeroArt,releaseHeroArt}=await import('./client/src/actors/hero-art-live.ts');
const {setArtLite}=await import('./client/src/actors/art-lite.ts');
const {setActorCameraFade,clearActorCameraFade}=await import('./client/src/render/gfx/companion-camera-fade.ts');
globalThis.location={search:'?heroart=1'};
const meshes=r=>{const a=[];r.root.traverse(o=>{if(o.isMesh)a.push(o)});return a};
const rows=[];
for(const mode of ['existing','clear-before-remount'])for(const [name,over] of [['default',{}],['long-bun',{hairStyle:'bun',top:'long',beard:'full'}],['female-vest',{gender:'female',top:'vest',hairStyle:'long'}]]){
 const look={...defaultHeroLook(),...over};setArtLite(false);const rig=createHeroAdult(look),base=new Set(meshes(rig));attachHeroArt(rig,look);let lite=false;
 for(let i=0;i<8;i++){
  const old=meshes(rig).filter(m=>!base.has(m));const originals=new Set(old.map(m=>m.material));assert.ok([...originals].every(m=>!Array.isArray(m)));
  const counts=new Map();const watch=m=>{counts.set(m,0);m.addEventListener('dispose',()=>counts.set(m,counts.get(m)+1))};for(const m of originals)watch(m);
  setActorCameraFade(rig.root,.45);const copies=new Set(old.map(m=>m.material));assert.equal(copies.size,originals.size);for(const m of copies){assert.ok(!originals.has(m));watch(m)}
  if(mode==='clear-before-remount')clearActorCameraFade(rig.root);
  lite=!lite;setArtLite(lite);rig.update(1/60);syncHeroArt(rig,1/60);setActorCameraFade(rig.root,.45);clearActorCameraFade(rig.root);
  assert.equal(rig.root.userData.heroArt.lite,lite);assert.ok(old.every(m=>!meshes(rig).includes(m)));
  const origDisposed=[...originals].filter(m=>counts.get(m)===1).length,copyOnce=[...copies].filter(m=>counts.get(m)===1).length,copyTwice=[...copies].filter(m=>counts.get(m)===2).length;
  rows.push({mode,name,lite,originals:originals.size,origDisposed,copyOnce,copyTwice});
  if(mode==='clear-before-remount'){assert.equal(origDisposed,originals.size);assert.equal(copyOnce,copies.size)}else{assert.equal(origDisposed,0);assert.equal(copyTwice,copies.size)}
 }
 releaseHeroArt(rig);disposeRig(rig);
}
const summary=Object.fromEntries(['existing','clear-before-remount'].map(mode=>{const a=rows.filter(r=>r.mode===mode);return [mode,{cases:a.length,...Object.fromEntries(['originals','origDisposed','copyOnce','copyTwice'].map(k=>[k,a.reduce((s,r)=>s+r[k],0)]))}]}));console.log(JSON.stringify({summary,rows},null,2));
