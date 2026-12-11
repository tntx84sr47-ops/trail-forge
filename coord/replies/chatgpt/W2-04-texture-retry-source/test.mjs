import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const mode=process.argv[2];
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)));
const images=JSON.parse(readFileSync(new URL('./images.json',import.meta.url)));
globalThis.window=globalThis;globalThis.__TF_ASSETS=manifest;globalThis.location={search:'?noktx=1'};
globalThis.ImageData=class {constructor(data,width,height){Object.assign(this,{data,width,height});}};
const held=new Map(),calls=new Map();
class FixtureImage extends EventTarget {set src(value){this.url=value;const path=new URL(value,'http://local.invalid/').pathname.slice(1);assert(images[path],path);calls.set(path,(calls.get(path)??0)+1);assert(!held.has(path));held.set(path,this);}complete=false;}
globalThis.document={baseURI:'http://local.invalid/',createElementNS:(_ns,tag)=>{assert.equal(tag,'img');return new FixtureImage();}};
const api=await import(mode==='fixed'?'../w204-adopt/game/assets/w204-texture-fixed.mjs':'../w204-adopt/game/assets/loader-B9Fg5Dk0.js');
api.r({});
const spin=()=>new Promise(r=>setImmediate(r));
async function waitHeld(path){for(let i=0;i<100&&!held.has(path);i++)await spin();assert(held.has(path),path);}
function release(path,ok){const im=held.get(path);assert(im);held.delete(path);if(ok){Object.assign(im,images[path],{complete:true});im.dispatchEvent(new Event('load'));}else im.dispatchEvent(new Event('error'));}
const names=['grass_meadow','dirt_diff','rock_diff','rock_nor'];
for(const [i,name] of names.entries()){
 const rel=Object.keys(manifest.a).find(x=>x.startsWith('assets/ground/'+name+'.'));assert(rel);const path='assets/ground/'+name+'.webp';const url='./'+rel;
 const request=()=>Array.from({length:8},(_,i)=>api.i(url,{priority:'core',normal:name.endsWith('_nor'),color:!name.endsWith('_nor'),wrap:i%2===0,repeat:i+1,mipmaps:i%2===0}));
 // first two files: a shared failed attempt, then explicitly retry after transport recovers
 if(i<2){const jobs=Promise.allSettled(request());await waitHeld(path);release(path,false);const a=await jobs;assert(a.every(x=>x.status==='rejected'));await spin();assert.equal(api.a.pending(),0);assert.equal(api.a.activeKeys.size,0);}
 const jobs=Promise.allSettled(request());await spin();
 if(i<2&&mode==='base'){const a=await jobs;assert(a.every(x=>x.status==='rejected'));assert(!held.has(path));assert.equal(calls.get(path),1);console.log(JSON.stringify({mode,name,retry:false,requests:calls.get(path),rejected:8}));continue;}
 await waitHeld(path);release(path,true);const results=await jobs;assert(results.every(x=>x.status==='fulfilled'));const tex=results.map(x=>x.value);assert.equal(new Set(tex).size,8);const sourceCount=new Set(tex.map(t=>t.source)).size;assert.equal(sourceCount,mode==='fixed'?1:8);assert.equal(new Set(tex.map(t=>t.image)).size,1);for(let j=0;j<8;j++){const t=tex[j];assert(t.userData.loaded);assert.equal(t.repeat.x,j+1);assert.equal(t.generateMipmaps,j%2===0);assert.equal(t.image.width,images[path].width);assert.equal(t.image.sha256,images[path].sha256);assert.equal(t.colorSpace,name.endsWith('_nor')?'':'srgb');}
 const warm=await api.i(url,{priority:'core'});assert.equal(warm.image,tex[0].image);assert.equal(warm.source===tex[0].source,mode==='fixed');assert.equal(calls.get(path),i<2?2:1);await spin();assert.equal(api.a.pending(),0);assert.equal(api.a.activeKeys.size,0);console.log(JSON.stringify({mode,name,retry:i<2?true:null,requests:calls.get(path),sourceCount,distinctTextures:tex.length,assetHash:tex[0].image.sha256,optionsPreserved:true}));
}
console.log(JSON.stringify({mode,stats:{...api.a,pending:api.a.pending(),activeKeys:[...api.a.activeKeys]}}));
