import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {t as createGame} from '../w204-opt/game/assets/create-game-DiBP3iiC.js';
import {ownWorldPart,releaseWorldPart} from './world-part-lifetime.ts';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const {Z:grass,Q:reeds,nt:water}=await import('../w204-opt/game/assets/atmosphere-DWjA3j1N.js');
const hash=(root)=>{const h=createHash('sha256');root.traverse(o=>{if(!o.geometry)return;for(const a of Object.values(o.geometry.attributes))h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));if(o.geometry.index){const a=o.geometry.index.array;h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}if(o.instanceMatrix){const a=o.instanceMatrix.array;h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}});return h.digest('hex');};
function scan(roots){const records=new Map();const add=(r,kind,bytes)=>{if(records.has(r))return;const record={kind,bytes,events:0};r.addEventListener('dispose',()=>record.events++);records.set(r,record);};for(const root of roots)root.traverse(o=>{if(o.geometry){let b=Object.values(o.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(o.geometry.index?.array.byteLength??0);add(o.geometry,'geometry',b);}if(o.isInstancedMesh)add(o,'instance',o.instanceMatrix.array.byteLength+(o.instanceColor?.array.byteLength??0));for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])add(m,'material',0);});const depth=roots[0].getObjectByName('water-surface').material.uniforms.uDepth.value;add(depth,'depth',depth.image.data.byteLength);return records;}
const sums=(records)=>{const counts={},bytes={},events={};for(const {kind,bytes:b,events:e} of records.values()){counts[kind]=(counts[kind]??0)+1;bytes[kind]=(bytes[kind]??0)+b;events[kind]=(events[kind]??0)+e;}return {counts,bytes,events};};
const rows=[];
for(const seed of [42,43])for(const map of ['moontrail','florida'])for(const tier of ['low','high']){
 const game=createGame({seed,mapId:map,worldV:2});const count=tier==='high'?85000:10000,reedCount=tier==='high'?700:400;
 // Real texture instance borrowed as a sky uniform, not an owned lake depth map.
 const donor=water(game),skyTexture=donor.getObjectByName('water-surface').material.uniforms.uDepth.value;let skyDisposes=0;skyTexture.addEventListener('dispose',()=>skyDisposes++);const sky={uniforms:{texDay:{value:skyTexture}}};
 const make=()=>[water(game,sky),grass(game,count),reeds(game,reedCount)];
 const old=make(),next=make();const records=scan(old),survivors=scan(next);assert([...records.keys()].every(r=>!survivors.has(r)));const before=next.map(hash);const scene=old[0].constructor;const parent=new scene();parent.add(...old,...next);
 parent.remove(...old);const baseline=sums(records);assert([...records.values()].every(r=>r.events===0));
 // The exact factory registration calls from the proposed source integration, using actual objects.
 ownWorldPart(old[0],old[0].children,[old[0].getObjectByName('water-surface').material.uniforms.uDepth.value]);ownWorldPart(old[1],[old[1]]);ownWorldPart(old[2],old[2].children);
 for(const root of old){releaseWorldPart(root);releaseWorldPart(root);}assert([...records.values()].every(r=>r.events===1));assert([...survivors.values()].every(r=>r.events===0));assert.equal(skyDisposes,0);assert.deepEqual(next.map(hash),before);assert(next.every(r=>r.parent===parent));
 const row={seed,map,tier,baseline,fixed:sums(records),sharedSkyDisposes:skyDisposes,survivorEvents:sums(survivors).events,geometryHashesUnchanged:true};rows.push(row);console.log(JSON.stringify(row));
}
console.log(JSON.stringify({cases:rows.length,passed:rows.length,scope:'actual compiled factories and Three dispose events; explicit registration calls, no WebGL allocation or actual main rebuild'}));
