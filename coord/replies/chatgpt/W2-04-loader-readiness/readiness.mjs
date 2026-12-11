import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const [mode,scenario]=process.argv.slice(2);
globalThis.window=globalThis;globalThis.localStorage={getItem:()=>null};globalThis.ProgressEvent=class extends Event{constructor(type,opts){super(type);Object.assign(this,opts)}};
const RealRequest=globalThis.Request;globalThis.Request=class extends RealRequest{constructor(url,opts){super(new URL(url,'http://local.invalid/'),opts)}};
const pending=new Map();globalThis.fetch=req=>new Promise((resolve,reject)=>{const name=(typeof req==='string'?req:req.url).split('/').at(-1);assert(!pending.has(name));pending.set(name,{resolve,reject})});
const {j:manager}=await import('../w204-adopt/game/assets/three.core-C8FRcZiR.js');const {t:GLTFLoader}=await import('../w204-adopt/game/assets/GLTFLoader-CUOcpiaP.js');
const api=await import(mode==='fixed'?'../w204-adopt/game/assets/w204-loader-fixed.mjs':'../w204-adopt/game/assets/loader-B9Fg5Dk0.js');
const events=[];let active=0;for(const type of ['itemStart','itemError','itemEnd']){const fn=manager[type].bind(manager);manager[type]=url=>{if(/\.glb$/.test(url)){if(type==='itemStart')active++;if(type==='itemEnd')active--;events.push({type,url,active});}return fn(url)}}
api.s();api.s(); // trackModelLoads is idempotent
const loader=new GLTFLoader();const good=scenario==='two-fail' ? ['PalmTree_1.glb','BirchTree_1.glb'] : ['PineTree_1.glb'];const bad=['two-fail','two-parse'].includes(scenario)?['fail-one.glb','fail-two.glb']:scenario==='normal'?[]:['fail-one.glb'];
const jobs=[...good,...bad].map(name=>loader.loadAsync('./assets/nature/'+name).then(v=>({name,ok:true,mesh:!!v.scene}),e=>({name,ok:false,error:String(e)})));
api.n(); // actual afterFirstFrame; no queued core textures in this fixture
assert.equal(pending.size,good.length+bad.length);
for(const name of bad) {if(['parse-fail','two-parse'].includes(scenario))pending.get(name).resolve(new Response(new Uint8Array([0,1,2,3])));else pending.get(name).reject(Error('controlled transport failure'));}
await sleep(180);const before={ready:window.__tfLoad.coreReady,coreAt:window.__tfLoad.coreAt,active};assert(active>0);
for(const name of good){const bytes=readFileSync(new URL('./'+name,import.meta.url));pending.get(name).resolve(new Response(bytes,{headers:{'Content-Length':String(bytes.length),'Content-Type':'application/octet-stream'}}));}
const result=await Promise.all(jobs);for(let i=0;i<30&&!window.__tfLoad.coreReady;i++)await sleep(50);assert.equal(active,0);assert(window.__tfLoad.coreReady);assert.equal(result.filter(x=>x.ok).length,good.length);assert.equal(result.filter(x=>!x.ok).length,bad.length);assert(result.filter(x=>x.ok).every(x=>x.mesh));
const early=before.ready;assert.equal(early,mode==='base'&&['transport-fail','two-fail','two-parse'].includes(scenario));console.log(JSON.stringify({mode,scenario,early,before,final:window.__tfLoad,result:result.map(x=>({name:x.name,ok:x.ok})),events}));
