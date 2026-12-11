import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import { Q as Group, c as Box3, Dr as Vector3 } from './three.core-C8FRcZiR.js';
import { t as GLTFLoader } from './GLTFLoader-CUOcpiaP.js';
const sha=s=>createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');
const base=fs.readFileSync('glb-hero.ts','utf8'),candidate=fs.readFileSync('glb-hero-candidate.ts','utf8');
assert.equal(sha(base),'15cd2935e0f4054b005ef0842cf5041a2ff6edd2');
// Only transport is substituted. Real GLTFLoader parser, original rig factory, real Three classes.
class LocalLoader extends GLTFLoader {async loadAsync(file){const b=fs.readFileSync(file);return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}}
function factory(src){const js=stripTypeScriptTypes(src).replace(/^import .*;\r?$/gm,'').replace('export async function','async function');return new Function('THREE','GLTFLoader',js+'\nreturn createHeroFromGlb;')({Group,Box3,Vector3},LocalLoader);}
const f0=factory(base),f1=factory(candidate);
const rootdir=process.argv[2]??'.';
const load=async(file,fn)=>fn(`${rootdir}/${file}`);
const r0=await load('Adventurer-weights-review.glb',f0),r1=await load('Adventurer-meter-review.glb',f1);
await assert.rejects(load('Adventurer-weights-review.glb',f1),/metre-unit/);
const meshList=root=>{const a=[];root.traverse(o=>{if(o.isSkinnedMesh)a.push(o)});return a};
const visible=root=>meshList(root).filter(o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true});
const counts=root=>({meshes:visible(root).length,triangles:visible(root).reduce((n,m)=>n+m.geometry.index.count/3,0)});
const before0=counts(r0.root),before1=counts(r1.root);assert.deepEqual(before0,{meshes:4,triangles:1678});assert.deepEqual(before1,{meshes:16,triangles:6796});
const skinBefore=new Map(meshList(r1.root).map(m=>[m.name,{material:m.material,color:m.material.color.getHexString(),name:m.material.name}]));
const slots={hair:'#56291c',shirt:'#324a73',pants:'#59482d'};
r0.setSlots(slots);r1.setSlots(slots);
const slotRows=meshList(r1.root).map(m=>{const b=skinBefore.get(m.name);return {mesh:m.name,material:b.name,before:b.color,after:m.material.color.getHexString(),sameMaterial:m.material===b.material}});
const desired=m=>m.material==='Hair_Brown'?'56291c':/Adventurer_Body_/.test(m.mesh)&&['Green','LightGreen'].includes(m.material)?'324a73':/Adventurer_Legs_/.test(m.mesh)&&m.material==='LightGreen'?'59482d':m.before;
assert(slotRows.every(m=>m.after===desired(m)&&m.sameMaterial));
const legacySkin=meshList(r0.root).filter(m=>m.material.name==='Skin').map(m=>m.material.color.getHexString());assert(legacySkin.every(v=>v==='59482d'));
const paletteIds=meshList(r1.root).map(m=>m.material.uuid);for(let i=0;i<100;i++)r1.setSlots(slots);assert.deepEqual(meshList(r1.root).map(m=>m.material.uuid),paletteIds);
// sample full actual existing animation factory, world-space vertices incl hidden ones
const modes=['idle','walk','run','sprint','swim','jump','fall','axe','pick','aim','ride'];
function scan(r){r.root.updateMatrixWorld(true);let bad=0,low=Infinity,high=-Infinity,n=0;const p=new Vector3();for(const m of meshList(r.root)){m.skeleton.update();for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,p);p.applyMatrix4(m.matrixWorld);n++;if(!p.toArray().every(Number.isFinite))bad++;else{low=Math.min(low,p.y);high=Math.max(high,p.y)}}}return {bad,low,high,n}}
const samples=[];for(const [name,r] of [['legacy-repaired',r0],['metre-review',r1]]){let total=0,maxBad=0;for(const anim of modes){r.setAnim(anim);let low=Infinity,high=-Infinity,hipMin=Infinity,hipMax=-Infinity;for(let f=0;f<30;f++){r.update(1/60);const x=scan(r);maxBad+=x.bad;total+=x.n;low=Math.min(low,x.low);high=Math.max(high,x.high);const hip=r.root.getObjectByName('Hips').getWorldPosition(new Vector3()).y;hipMin=Math.min(hipMin,hip);hipMax=Math.max(hipMax,hip)}samples.push({name,anim,lowestY:low,highestY:high,hipTravel:hipMax-hipMin})}assert.equal(maxBad,0);console.log('VERTEX_SAMPLES',name,total);}
const oldRun=samples.find(x=>x.name==='legacy-repaired'&&x.anim==='run'),newRun=samples.find(x=>x.name==='metre-review'&&x.anim==='run');assert(oldRun.hipTravel>.5);assert(newRun.hipTravel<.1);assert(oldRun.hipTravel/newRun.hipTravel>90);
// Authoritative position setter must retain model-local offset, not require replant.
r1.setAnim('idle');r1.update(0);const a=scan(r1);r1.root.position.set(12,3,-5);const b=scan(r1);assert(Math.abs(b.low-a.low-3)<1e-5);assert(Math.abs(b.high-a.high-3)<1e-5);
console.log(JSON.stringify({base:sha(base),candidate:sha(candidate),before0,before1,legacySkin,slots:slotRows,samples,rootPositionOffsetDelta:b.low-a.low},null,2));
