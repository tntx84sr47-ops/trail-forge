import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.ProgressEvent=class extends Event{constructor(type,opts){super(type);Object.assign(this,opts)}};
const RealRequest=globalThis.Request;globalThis.Request=class extends RealRequest{constructor(url,opts){super(new URL(url,'http://local.invalid/'),opts)}};
const calls=new Map(), fail=new Set();
globalThis.fetch=async req=>{const url=typeof req==='string'?req:req.url;const name=url.split('/').at(-1).split('?')[0];calls.set(name,(calls.get(name)??0)+1);await new Promise(r=>setTimeout(r,5));if(fail.has(name))throw Error('controlled load failure');const b=readFileSync(new URL('../w204-opt/game/assets/nature/'+name,import.meta.url));return new Response(b,{headers:{'Content-Length':String(b.length),'Content-Type':'application/octet-stream'}})};
const base=await import('../w204-opt/game/assets/w204-dedup-base.mjs');const fixed=await import('../w204-opt/game/assets/w204-dedup-fixed.mjs');
const geoHash=parts=>{const h=createHash('sha256');for(const {geo} of parts){for(const [k,a] of Object.entries(geo.attributes)){h.update(k);h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));}if(geo.index){const a=geo.index.array;h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}}return h.digest('hex')};
const names=['PineTree_1.glb','BirchTree_1.glb','PalmTree_1.glb','CommonTree_1.glb'];let before=0,after=0;
for(const name of names){let ref;for(const [mode,api] of [['base',base],['fixed',fixed]]){const start=calls.get(name)??0;const url='./assets/nature/'+name;const parts=await Promise.all(Array.from({length:8},()=>api.loadParts(url)));const unique=new Set(parts.map(p=>p[0].geo)).size;const hashes=parts.map(geoHash);assert.equal(new Set(hashes).size,1);const warm=await api.loadParts(url);assert(parts.some(p=>p===warm));assert.equal(unique,mode==='base'?8:1);if(mode==='base'){ref=hashes[0];before+=unique;}else{assert.equal(hashes[0],ref);after+=unique;}console.log(JSON.stringify({name,mode,concurrent:8,uniqueGeometry:unique,fetches:(calls.get(name)??0)-start,hash:hashes[0],warmSame:true}));}}
for(const name of ['Rock_1.glb','Bush_1.glb']){const url='./assets/nature/'+name;fail.add(name);const a=await Promise.allSettled(Array.from({length:8},()=>fixed.loadParts(url)));assert(a.every(x=>x.status==='rejected'));fail.delete(name);const b=await Promise.all(Array.from({length:8},()=>fixed.loadParts(url)));assert.equal(new Set(b.map(p=>p[0].geo)).size,1);assert.equal(await fixed.loadParts(url),b[0]);console.log(JSON.stringify({name,failed:8,retry:8,uniqueGeometry:1,warmSame:true}));}
console.log(JSON.stringify({before,after,parity:names.length,retry:2}));
