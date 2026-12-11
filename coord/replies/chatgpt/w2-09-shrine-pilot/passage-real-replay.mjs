import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from '../newer/game/assets/create-game-DYeFn_qJ.js';
import {o as world2Spaces,O as DUNGEON_DEFS} from '../newer/game/assets/spaces-DU3fjeeg.js';
import {dungeonArtLayout} from './layout.js';
import {DungeonArtView as Old} from './dungeon-art-live-original.js';
import {DungeonArtView as New} from './dungeon-art-live.js';
import {inspectShrinePassage as oldInspect} from './w2-09-shrine-passage.mjs';
import {inspectShrinePassage as inspect} from './passage-v2.mjs';
import {toWorld,spaceProvider} from './provider.js';
const asset=readFileSync(process.argv[2]);const sha=createHash('sha256').update(asset).digest('hex');assert.equal(sha,'6d315354045bdd08cd6a117a46e39374b4d62c5b34cb17482474ef635a74a1be');
globalThis.self=globalThis;globalThis.ProgressEvent=class{constructor(type,p){this.type=type;Object.assign(this,p)}};globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});T.TextureLoader.prototype.load=function(){return new T.Texture()};
const realFetch=globalThis.fetch;globalThis.fetch=async(req,...args)=>{if((typeof req==='string'?req:req.url)==='https://review.invalid/assets/review/w209-shrine-seed42.glb')return new Response(asset,{headers:{'Content-Type':'model/gltf-binary'}});return realFetch(req,...args)};
const game=createGame({seed:42,mapId:'moontrail',worldV:2}),d=spaceProvider().dungeons(game.state).find(d=>d.id==='flooded_shrine'),mods=dungeonArtLayout(d,DUNGEON_DEFS[d.id]),door=mods[0];
const rooms=DUNGEON_DEFS[d.id].rooms.map(r=>({kind:r.kind,...toWorld(d,r.at,r.side??0)}));const boss=rooms.find(r=>r.kind==='boss');const slot=d.slots.find(s=>s.kind==='boss');assert.ok(boss&&slot&&boss.x===slot.x&&boss.z===slot.z);assert.equal(typeof d.boss,'string');const L=Math.hypot(boss.x-door.x,boss.z-door.z);const dot=(Math.sin(door.yaw)*(boss.x-door.x)+Math.cos(door.yaw)*(boss.z-door.z))/L;assert.ok(dot>.999999);
game.state.quality='high';Object.assign(game.state.player.position,{x:door.x,z:door.z,y:game.heightAt(door.x,door.z)});
const upd=v=>{for(let i=0;i<16;i++)v.update(game)};globalThis.location={search:''};const old=new Old();upd(old);globalThis.location={search:'?shrinepilot=1'};const cand=new New();upd(cand);for(let i=0;i<500&&cand.shrinePreview.state==='loading';i++)await new Promise(r=>setTimeout(r,5));assert.equal(cand.shrinePreview.state,'ready');upd(cand);assert.equal(cand.shrinePreview.state,'mounted');
const model=cand.shrinePreview.model,roomName='g5-room:flooded_shrine';const scene=new T.Scene();scene.add(cand.group);assert.equal(model.parent.name,roomName);console.error('actual root',model.name,'door',door,'boss',d.boss,'dot',dot);
function run(group,rootName,opts={},fn=inspect,override={}){const sc=new T.Scene();sc.add(group);globalThis.window={__tf:{scene:sc,state:game.state,game},__tfB1:{dg:(id)=>{assert.equal(id,d.id);return {door:{x:door.x,z:door.z},boss:d.boss,rooms,...override}}}};try{return fn({rootName,...opts})}finally{delete globalThis.window}}
assert.ok(model.name);assert.throws(()=>run(cand.group,model.name,{},oldInspect),/Invalid door frame/);assert.throws(()=>run(cand.group,model.name,{},inspect,{rooms:[]}),/Missing unique/);assert.throws(()=>run(cand.group,model.name,{},inspect,{rooms:[boss,boss]}),/Missing unique/);const base=run(old.group,roomName),full=run(cand.group,roomName),pilot=run(cand.group,model.name);assert.equal(pilot.triangles,41326);assert.equal(pilot.degenerate,0);assert.deepEqual(run(cand.group,model.name,{},oldInspect,{boss}),pilot);assert.deepEqual(run(cand.group,model.name,{},inspect,{boss}),pilot);
const widths=[];for(const halfWidth of [.35,.5,.65,.75,.85,.95,1.05]){const r=run(cand.group,model.name,{halfWidth});widths.push({width:halfWidth*2,hits:r.hits,byMesh:r.byMesh,examples:r.examples});}
const extended=[];for(const halfDepth of [2.5,3.5,4.5,5.5]){const r=run(cand.group,model.name,{halfDepth});extended.push({depth:2*halfDepth,hits:r.hits,byMesh:r.byMesh,examples:r.examples})}
const out={scope:'exact remote SAT probe with coordinate adapter fix and actual Three r187 importer and mounted managers; historical compiled core, mocked image decoding; fixed flat prism, surface overlap only, not renderer or collision',sha,three:T.REVISION,door,bossId:d.boss,boss,rooms,dot,rootName:model.name,base,full,pilot,widths,extended};writeFileSync(process.argv[3],JSON.stringify(out,null,2));console.log(JSON.stringify({base:[base.triangles,base.hits],full:[full.triangles,full.hits],pilot:[pilot.triangles,pilot.hits],widths:widths.map(r=>[r.width,r.hits]),extended:extended.map(r=>[r.depth,r.hits]),root:model.name}));
