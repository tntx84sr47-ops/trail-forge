import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as createGame} from '../w204-opt/game/assets/create-game-DiBP3iiC.js';
import {releaseForest} from './forest-lifetime.ts';
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.ProgressEvent=class extends Event{constructor(type,opts){super(type);Object.assign(this,opts)}};
const RealRequest=globalThis.Request;globalThis.Request=class extends RealRequest{constructor(url,opts){super(new URL(url,'http://local.invalid/'),opts)}};
globalThis.fetch=async req=>{const url=typeof req==='string'?req:req.url;const name=url.split('/').at(-1);const b=readFileSync(new URL('../w204-opt/game/assets/nature/'+name,import.meta.url));return new Response(b,{headers:{'Content-Length':String(b.length),'Content-Type':'application/octet-stream'}})};
const base=await import('../w204-opt/game/assets/atmosphere-DWjA3j1N.js');const fixed=await import('../w204-opt/game/assets/w204-forest-fixed.mjs');
const fakeRenderer=()=>({shadowMap:{enabled:true},getRenderTarget:()=>null,getClearColor(c){return c.set(0)},getClearAlpha:()=>1,setClearColor(){},setRenderTarget(){},clear(){},render(){}});
function watch(root){const owned=new Set(),shared=new Set();for(const o of root.children){owned.add(o);if(o.name==='tree-colliders'||o.name==='tree-impostors'||!root.userData.lod&&root.children.length===4){owned.add(o.geometry);owned.add(o.material)}else{shared.add(o.geometry);shared.add(o.material)}}if(root.userData.lod)owned.add(root.userData.lod.target);const count=new Map();for(const o of [...owned,...shared]){count.set(o,0);o.addEventListener('dispose',()=>count.set(o,count.get(o)+1))}return {owned,shared,count,events:which=>[...which].reduce((s,o)=>s+count.get(o),0)}}
const key=g=>[g.state.seed,g.state.worldV,g.state.mapId,g.state.quality].join(':');
function makeHarness(mode,game,trees,scene,renderer){const code=readFileSync(new URL(`./upgrade-${mode}.js`,import.meta.url),'utf8');return new Function('game','trees','scene','renderer','createGlbForest','releaseForest','forestKey',`let forestEpoch=0; const isSoftware=false, terrain={},builds={group:{}},camp={}; let colliders=[];function treeColliderRoot(){return trees.getObjectByName('tree-colliders')??trees.children[0]??trees;} ${code};return {upgradeForest,setGame(g){game=g;},current(){return trees},collider(){return colliders[1]}}`)(game,trees,scene,renderer,(_g,_c,_r)=>new Promise(resolve=>queue.push(resolve)),releaseForest,key)}
let queue=[];const rows=[];
for(const seed of [42,43])for(const firstMap of ['moontrail','florida'])for(const mode of ['base','fixed']){
 const api=mode==='base'?base:fixed, secondMap=firstMap==='moontrail'?'florida':'moontrail';const g1=createGame({seed,mapId:firstMap,worldV:2}),g2=createGame({seed,mapId:secondMap,worldV:2});const renderer=fakeRenderer();
 const old=await api.G(g1,90,renderer), next=await api.G(g2,160,renderer), survivor=await api.G(g1,90,renderer);assert(old.userData.lod&&next.userData.lod&&survivor.userData.lod);assert(old.getObjectByName('tree-colliders').count>0);
 const wOld=watch(old),wNext=watch(next),wSurvivor=watch(survivor);assert([...wOld.shared].some(o=>wSurvivor.shared.has(o)));
 // Actual old upgradeForest body, controlled promise completion; scene is actual Three Group.
 const parent=new old.constructor();const start=new old.constructor();parent.add(start);queue=[];const h=makeHarness(mode,g1,start,parent,renderer);const a=h.upgradeForest();h.setGame(g2);const b=h.upgradeForest();assert.equal(queue.length,2);queue[1](next);await b;assert.equal(h.current(),next);queue[0](old);await a;const staleInstalled=h.current()===old;assert.equal(staleInstalled,mode==='base');assert.equal(h.collider(),h.current().getObjectByName('tree-colliders'));assert.equal(parent.children.length,1);
 if(mode==='fixed'){assert.equal(wOld.events(wOld.owned),wOld.owned.size);assert.equal(wOld.events(wOld.shared),0);assert.equal(wNext.events(wNext.owned),0);assert.equal(wSurvivor.events(wSurvivor.owned),0);releaseForest(old);assert.equal(wOld.events(wOld.owned),wOld.owned.size);}else assert.equal(wOld.events(wOld.owned),0);
 const row={seed,firstMap,mode,staleInstalled,oldOwned:wOld.owned.size,oldDisposes:wOld.events(wOld.owned),sharedDisposes:wOld.events(wOld.shared),nextDisposes:wNext.events(wNext.owned),oldTreeCount:old.getObjectByName('tree-colliders').count,nextTreeCount:next.getObjectByName('tree-colliders').count};rows.push(row);console.log(JSON.stringify(row));
}
console.log(JSON.stringify({pairs:4,baselineStale:rows.filter(r=>r.mode==='base'&&r.staleInstalled).length,fixedStale:rows.filter(r=>r.mode==='fixed'&&r.staleInstalled).length,fixedDisposes:rows.filter(r=>r.mode==='fixed').reduce((s,r)=>s+r.oldDisposes,0)}));
for(const seed of [42,43])for(const mapId of ['moontrail','florida']){
 const g=createGame({seed,mapId,worldV:2}),renderer=fakeRenderer();
 const fallback=fixed.et(g,80),normal=await fixed.G(g,90,renderer),late=await fixed.G(g,160,renderer);assert.equal(fallback.children.length,4);
 const wf=watch(fallback),wn=watch(normal),wl=watch(late),scene=new normal.constructor();scene.add(fallback);queue=[];
 const h=makeHarness('fixed',g,fallback,scene,renderer);const a=h.upgradeForest();queue[0](normal);await a;assert.equal(h.current(),normal);assert.equal(wf.events(wf.owned),wf.owned.size);assert.equal(wn.events(wn.owned),0);
 const b=h.upgradeForest();g.state.quality=g.state.quality==='high'?'low':'high';queue[1](late);await b;assert.equal(h.current(),normal);assert.equal(wl.events(wl.owned),wl.owned.size);assert.equal(wl.events(wl.shared),0);assert.equal(wn.events(wn.owned),0);assert.equal(scene.children.length,1);
 scene.remove(normal);releaseForest(normal);releaseForest(normal);assert.equal(wn.events(wn.owned),wn.owned.size);assert.equal(wn.events(wn.shared),0);
 console.log(JSON.stringify({seed,mapId,normalReplacement:true,fallbackDisposes:wf.events(wf.owned),qualityMismatchRejected:true,lateDisposes:wl.events(wl.owned),normalDisposes:wn.events(wn.owned)}));
}
