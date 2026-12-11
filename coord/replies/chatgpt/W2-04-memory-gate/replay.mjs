import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t as createGame} from '../w204-opt/game/assets/create-game-DiBP3iiC.js';
import {ownWorldPart,releaseWorldPart} from '../w204-memory/world-part-lifetime.ts';
import {releaseForest} from '../w204-forest/forest-lifetime.ts';
import {gpuMemory,instrumentGl} from './gpu-mem.ts';
import {lifecycleProbe} from './probe.mjs';
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.ProgressEvent=class extends Event{constructor(type,opts){super(type);Object.assign(this,opts)}};
const RealRequest=globalThis.Request;globalThis.Request=class extends RealRequest{constructor(url,opts){super(new URL(url,'http://local.invalid/'),opts)}};
globalThis.fetch=async req=>{const name=(typeof req==='string'?req:req.url).split('/').at(-1);const b=readFileSync(new URL('../w204-opt/game/assets/nature/'+name,import.meta.url));return new Response(b,{headers:{'Content-Length':String(b.length),'Content-Type':'application/octet-stream'}})};
const base=await import('../w204-opt/game/assets/atmosphere-DWjA3j1N.js');const fixed=await import('../w204-opt/game/assets/w204-forest-fixed.mjs');
const fakeRenderer=()=>({shadowMap:{enabled:true},getRenderTarget:()=>null,getClearColor(c){return c.set(0)},getClearAlpha:()=>1,setClearColor(){},setRenderTarget(){},clear(){},render(){},info:{memory:{textures:0,geometries:0}}});
const rows=[];
for(const seed of [42,43])for(const map of ['moontrail','florida'])for(const mode of ['base','fixed']){
 const api=mode==='base'?base:fixed,g=createGame({seed,mapId:map,worldV:2}),renderer=fakeRenderer();instrumentGl({});
 const create=async(q)=>[api.nt(g),api.Z(g,q==='high'?85000:10000),api.Q(g,q==='high'?700:400),await api.G(g,q==='high'?160:90,renderer)];
 const old=await create('high'),next=await create('low'),scene=new old[0].constructor();scene.add(...old);
 let quality='high';globalThis.__tf={scene,state:g.state,gpuMem:()=>gpuMemory(scene,renderer),stats:()=>({quality,drawCalls:0,triangles:0}),buildSha:()=> '01b4a3ed-offline-fixture'};
 const a=lifecycleProbe({action:'arm',expectedQuality:'high'});assert(a.forestReady);assert(a.watched>20);
 scene.remove(...old);scene.add(...next);quality='low';
 if(mode==='fixed'){
  ownWorldPart(old[0],old[0].children,[old[0].getObjectByName('water-surface').material.uniforms.uDepth.value]);ownWorldPart(old[1],[old[1]]);ownWorldPart(old[2],old[2].children);
  for(const root of old.slice(0,3))releaseWorldPart(root);releaseForest(old[3]);
 }
 const b=lifecycleProbe({action:'collect',expectedQuality:'low'});assert.equal(b.remaining,0);assert.equal(b.sharedDisposed.length,0);assert(Object.keys(a.roots).every(k=>a.roots[k]!==b.roots[k]));
 const owned=b.events.filter(e=>e.kind!=='shared').length;assert.equal(b.missing.length,mode==='fixed'?0:owned);assert.equal(globalThis.__w204Probe,undefined);
 const row={seed,map,mode,owned,missing:b.missing.length,shared:b.events.length-owned,sharedDisposed:b.sharedDisposed.length,sceneBefore:a.scene,sceneAfter:b.scene,glSynthetic:b.gl};rows.push(row);console.log(JSON.stringify(row));
}
console.log(JSON.stringify({pairs:4,baselineMissing:rows.filter(r=>r.mode==='base').reduce((n,r)=>n+r.missing,0),candidateMissing:rows.filter(r=>r.mode==='fixed').reduce((n,r)=>n+r.missing,0),scope:'actual GLB/Three factory objects; existing sceneMemory; fake GL and atlas renderer; no browser'}));
