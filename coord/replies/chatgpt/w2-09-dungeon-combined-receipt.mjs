import assert from 'node:assert/strict';
import * as THREE from 'three';
import {t as createGame,mr as spaceProvider,hr as toWorld,Jn as DUNGEON_DEFS} from '../current/game/assets/create-game-DiBP3iiC.js';
import {dungeonArtLayout} from './dungeon-art-layout.js';
import {dungeonModules} from './dungeon-recipes.js';
import {dungeonEntryArt} from './dungeon-entry-art.js';
import {dungeonFloorSeat} from './dungeon-floor-seat.js';
import {DungeonArtView as Baseline} from './dungeon-art-live.js';
THREE.TextureLoader.prototype.load=function(){return new THREE.Texture()};
const rows=[];const modes=[['off',''],['floor','?dungeonfloorseat=1'],['entry','?dungeonentryart=1'],['both','?dungeonfloorseat=1&dungeonentryart=1']];
function signature(room){return room.children.filter(o=>o.isInstancedMesh).map(m=>({count:m.count,mat:m.material.customProgramCacheKey(),matrix:Array.from(m.instanceMatrix.array),palette:Array.from(m.geometry.attributes.iPalette.array),surface:Array.from(m.geometry.attributes.iSurface.array)}));}
function target(v,id){return v.group.getObjectByName('g5-room:'+id);}
function release(v,g,root){const counts={geometry:0,material:0,instance:0};let expected=0,expectedInst=0;root.traverse(o=>{if(!o.isMesh)return;expected++;o.geometry.addEventListener('dispose',()=>counts.geometry++);o.material.addEventListener('dispose',()=>counts.material++);if(o.isInstancedMesh){expectedInst++;o.addEventListener('dispose',()=>counts.instance++);}});g.state.player.position.x=10000;g.state.player.position.z=10000;for(let i=0;i<16;i++)v.update(g);assert.equal(root.parent,null);assert(!v.group.children.length);assert.deepEqual(counts,{geometry:expected,material:expected,instance:expectedInst});return counts;}
for(const [mode,query] of modes){globalThis.location={search:query};const {DungeonArtView}=await import('./dungeon-art-combined.js?'+mode);
 for(const worldV of [1,2])for(const seed of worldV===1?[42]:[42,43])for(const mapId of ['moontrail','florida']){
  const g=createGame({seed,mapId,worldV});g.state.quality='high';const dungeons=spaceProvider().dungeons(g.state).filter(d=>d.mapId===mapId);
  for(const d of dungeons){const door=toWorld(d,70);const pos=g.state.player.position;Object.assign(pos,door);const baseline=new Baseline();baseline.update(g);const old=target(baseline,d.id);assert(old,d.id);const oldSig=signature(old);const disposedOld=release(baseline,g,old);Object.assign(pos,door);
  const next=new DungeonArtView();next.update(g);const room=target(next,d.id);assert(room,d.id);const sig=signature(room);const mods=dungeonArtLayout(d,DUNGEON_DEFS[d.id]);const recipes=new Map(dungeonModules(d.id).map(m=>[m.id,m]));const floorOn=worldV===2&&(mode==='floor'||mode==='both');const entryOn=worldV===2&&(mode==='entry'||mode==='both');const oldDoor=recipes.get('doorway');const newDoor=entryOn?dungeonEntryArt(d.id):oldDoor;
  const m=room.children.find(o=>o.isInstancedMesh);assert.equal(sig.length,oldSig.length);const oldCount=oldSig.reduce((n,r)=>n+r.count,0),newCount=sig.reduce((n,r)=>n+r.count,0);assert.equal(newCount-oldCount,newDoor.parts.length-oldDoor.parts.length);assert.equal(sig[0].mat,oldSig[0].mat);assert.equal(next.stats.modules,baseline.stats.modules);assert.equal(next.stats.built,baseline.stats.built);
  if(!floorOn&&!entryOn)assert.deepEqual(sig,oldSig);
  // Compare complete real instance transforms to original, using existing layout order for all box modules.
  const mtx=new THREE.Matrix4(),p=new THREE.Vector3();let idx=0,lifted=0,unchanged=0;
  for(const mod of mods){const recipe=mod.id==='doorway'?newDoor:recipes.get(mod.id);const parts=recipe.parts.filter(p=>p.shape==='box');if(mod.id==='floor'){const oldY=Math.min(g.heightAt(mod.x,mod.z),g.heightAt(mod.x-1,mod.z-1),g.heightAt(mod.x+1,mod.z-1),g.heightAt(mod.x-1,mod.z+1),g.heightAt(mod.x+1,mod.z+1))-.2;const expectedY=floorOn?dungeonFloorSeat(mod.x,mod.z,oldY,(x,z)=>g.heightAt(x,z),g.waterLevel):oldY;m.getMatrixAt(idx,mtx);p.setFromMatrixPosition(mtx);assert(Math.abs(p.x-mod.x)<.0002&&Math.abs(p.z-mod.z)<.0002&&Math.abs(p.y-expectedY-.125)<.0002);if(expectedY>oldY)lifted++;else unchanged++;}idx+=parts.length;}
  assert.equal(m.count,idx);const rel=room.getObjectByName('tf-dungeon-wall-relief');assert(rel&&rel.visible);assert.equal(rel.children.length,1);const disposed=release(next,g,room);assert.deepEqual(disposed,disposedOld);rows.push({worldV,seed,mapId,id:d.id,mode,oldCount,newCount,lifted,unchanged,disposed});
  }
 }
}
// Existing global disable flag must override both previews.
globalThis.location={search:'?dungeonart=0&dungeonfloorseat=1&dungeonentryart=1'};const {DungeonArtView}=await import('./dungeon-art-combined.js?disabled');const g=createGame({seed:42,mapId:'moontrail',worldV:2});Object.assign(g.state.player.position,toWorld(spaceProvider().dungeons(g.state)[0],70));const disabled=new DungeonArtView();disabled.update(g);assert.equal(disabled.group.children.length,0);assert.equal(disabled.stats.built,0);
console.log(JSON.stringify({three:THREE.REVISION,cases:rows.length,byMode:modes.map(([mode])=>({mode,n:rows.filter(r=>r.mode===mode).length,lifted:rows.filter(r=>r.mode===mode).reduce((n,r)=>n+r.lifted,0),addedInstances:rows.filter(r=>r.mode===mode).reduce((n,r)=>n+r.newCount-r.oldCount,0)})),defaultAndV1Exact:rows.filter(r=>r.mode==='off'||r.worldV===1).length,disabled:true,rows},null,2));
