import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SOLID_R,villageSolids,arriveRadius,SOLID_LOOK_M} from './shared/world/village-solids.ts';
import {pushOutOfSolids,PLAYER_BODY_R} from './shared/world/player-solids.ts';
import {createNativeBuildingMesh} from './client/src/world/village-meshes.ts';
import {loadModelKit,modelKitReady} from './client/src/render/models.ts';
const blob=s=>createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');
for(const [p,h] of Object.entries({'client/src/world/village-meshes.ts':'16048f3e46c36e57f93e6f0f16d7f3892aca0902','shared/world/player-solids.ts':'3f5fcb9288e97cb7f67e7cd0965e282fb9d99155','shared/villages/sim.ts':'a38ec95e0a4cc34269b83cce7a45ad1287820e4d','client/src/render/models.ts':'a91f20780d019b32fe944c555e93ffee771be2ce','shared/world/village-solids.ts':'011a0c87f66c4aa6c49810bacedcf0a03140c026','client/src/world/regional-village-live-exact.ts':'bbf2e7d93b5c6cd9ff2c6ce410ce4fab513f9b8a','client/src/render/gfx/regional-village-current.ts':'e3a4ba3668f9a0a1035700a1116c9cd9851bab46','client/src/render/gfx/regional-art-builder.ts':'4ebd35325b2b553ee30a22f211407239c864b893'}))assert.equal(blob(readFileSync(p,'utf8')),h,p);
const sim=readFileSync('shared/villages/sim.ts','utf8');const move=sim.slice(sim.indexOf('  const dx = n.tx - n.x;',sim.indexOf('  // T-36: someone standing in the water')),sim.indexOf('\n  if (!v) {',sim.indexOf('  // T-36: someone standing in the water')));assert.ok(move.includes('n.anim = \'walk\'')&&move.includes('DETOUR_YAWS'));
const detour="import {DETOUR_YAWS} from './shared/world/npc-water.ts';";
const moveFile='./move-extracted.ts',artFile='./client/src/world/regional-village-live-compare.ts';
const regions=['meadow','forest','lake','ridge','lighthouse'];
writeFileSync(moveFile,`import {arriveRadius,SOLID_LOOK_M,villageSolids} from './shared/world/village-solids.ts';\n${detour}\nexport function step(n:any,v:any,ctx:any,dt:number){\n${move}\n n.anim='arrived';\n}`,{flag:'wx'});
writeFileSync(artFile,readFileSync('./client/src/world/regional-village-live-exact.ts','utf8').replace("import { regionAt } from '@shared/world/regions.ts';",`const regionAt=(x:number)=>({id:${JSON.stringify(regions)}[x]});`).replace("from '../render/gfx/regional-village-buildings'","from '../render/gfx/regional-village-current'"),{flag:'wx'});
try{
 const {step}=await import(moveFile);const {regionalVillageMesh}=await import(artFile);globalThis.location={search:'?regionart=1'};
 const types=['house','warehouse','market','hall','forge','workshop','tower'];const rows=[];const headings=72;const heights=[.3,.9,1.5];
 const cases=types.flatMap(type=>type==='house'?[{type,uid:'a'},{type,uid:'b'},{type,uid:'c'}]:[{type,uid:'a'}]);
 const ray=new T.Raycaster();const route=(type,angle)=>{const v={id:type,center:{x:0,z:0},radius:40,buildings:[{type,x:0,z:0,stage:'done'}]};const u={x:Math.cos(angle),z:Math.sin(angle)};const n={x:u.x*12,z:u.z*12,y:0,tx:0,tz:0,profession:'adult',taskKind:'idle'};let iter=0;while(n.anim!=='arrived'&&iter++<300)step(n,v,{heightAt:()=>0},.05);assert.equal(n.anim,'arrived');const npcR=Math.hypot(n.x,n.z);const p={x:u.x*12,z:u.z*12};for(let i=0;i<120;i++){p.x-=u.x*.1;p.z-=u.z*.1;pushOutOfSolids(p,[v]);}return {npcR,playerR:Math.hypot(p.x,p.z),arrive:arriveRadius(villageSolids(v),0,0)};};
 const routes=Object.fromEntries(types.map(type=>[type,Array.from({length:headings},(_,i)=>route(type,2*Math.PI*i/headings))]));
 const check=(g,type,variant,tag)=>{g.updateMatrixWorld(true);let npcHits=0,playerHits=0,rayHits=0,maxNpc=0,maxPlayer=0;const byHeight={};for(const y of heights){const h={npc:0,player:0,hits:0};for(let i=0;i<headings;i++){const a=2*Math.PI*i/headings,x=Math.cos(a),z=Math.sin(a),r=routes[type][i];ray.set(new T.Vector3(x*12,y,z*12),new T.Vector3(-x,0,-z));const hit=ray.intersectObject(g,true)[0];if(!hit)continue;rayHits++;h.hits++;const edge=12-hit.distance;const n=edge-r.npcR,p=edge-r.playerR;if(n>1e-6){npcHits++;h.npc++;maxNpc=Math.max(maxNpc,n)}if(p>1e-6){playerHits++;h.player++;maxPlayer=Math.max(maxPlayer,p)}}byHeight[y]=h;}rows.push({type,variant,tag,rays:headings*heights.length,rayHits,npcHits,playerHits,maxNpc,maxPlayer,byHeight});};
 assert.equal(modelKitReady(),false);for(const {type,uid} of cases)check(createNativeBuildingMesh(type,uid,'done','wood'),type,'fallback',uid);
 const Request0=globalThis.Request;globalThis.Request=class extends Request0{constructor(input,opts){super(typeof input==='string'?new URL(input,'http://model-fixture.invalid/game/'):input,opts)}};globalThis.ProgressEvent??=class extends Event{constructor(t,p){super(t);Object.assign(this,p)}};
 globalThis.fetch=async req=>{const n=new URL(req.url??req).pathname.split('/').pop();const b=readFileSync(`model-fixtures/${n}`);return new Response(b,{headers:{'Content-Type':'model/gltf-binary','Content-Length':String(b.length)}})};
 await loadModelKit();assert.ok(modelKitReady());for(const {type,uid} of cases){const g=createNativeBuildingMesh(type,uid,'done','wood');assert.equal(g.name,'glb-building');check(g,type,'glb',uid);}
 for(const type of types)for(const [x,region] of regions.entries()){const g=regionalVillageMesh({villageBuildingType:type,stage:'done',mat:'wood',x,z:0});assert.ok(g);check(g,type,'regional',region);}
 const totals={};for(const variant of ['fallback','glb','regional']){const a=rows.filter(r=>r.variant===variant);totals[variant]={meshes:a.length,rays:a.reduce((s,r)=>s+r.rays,0),rayHits:a.reduce((s,r)=>s+r.rayHits,0),npcHits:a.reduce((s,r)=>s+r.npcHits,0),playerHits:a.reduce((s,r)=>s+r.playerHits,0),maxNpc:Math.max(...a.map(r=>r.maxNpc)),maxPlayer:Math.max(...a.map(r=>r.maxPlayer))};}console.log(JSON.stringify({three:T.REVISION,headings,heights,routeCount:types.length*headings,totals,rows},null,2));
}finally{unlinkSync(moveFile);unlinkSync(artFile);delete globalThis.location;}
