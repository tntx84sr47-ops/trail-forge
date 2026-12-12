import * as T from 'three';
import ts from '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {profileFor} from './client/src/render/quality.ts';
import {createSky as v5} from './client/src/render/sky-v5-candidate.ts';
import {createSky as clearance} from './client/src/render/sky-v5-clearance-review.ts';
const read=p=>readFileSync(p,'utf8');
const gitBlob=s=>createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');
const runtime=read('client/src/render/gfx/runtime.ts'),model=read('client/src/render/gfx/model.ts'),quality=read('client/src/render/quality.ts');
assert.equal(gitBlob(runtime),'42edb7a949696b42f94f6c49e5a556577408d7a7');assert.equal(gitBlob(model),'3cb59de5ef2f205798969fa0d6faffd655675048');assert.equal(gitBlob(quality),'85fce9b7ec430dfa06e79bc6abe8fca913ca3d7a');
const compiled=read('compiled/gear-meshes-aD1zCMD6.js');
const config=compiled.match(/\but=(\{schemaVersion:1,status:`proposal`,[\s\S]*?\}\});function dt\(/);assert.ok(config,'exact compiled graphics config');
const snap=runtime.match(/const v0=new THREE\.Vector3\(\),v1=[\s\S]*?\n\}(?=\nconst roadNodes)/);assert.ok(snap,'actual snap closure');
const settings=model.match(/export function shadowSettings\([\s\S]*?\n\}(?=\nexport function terrainWeights)/);assert.ok(settings,'actual shadowSettings');
// Evaluate only the extracted project-owned config and source functions, not full GraphicsArt.frame or renderer.
const code=ts.transpileModule(`const art=${config[1]};${settings[0]}\n${snap[0]}\nexport {snap};`,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {snap:snapLight,shadowSettings}=new Function('THREE',code.replace('export function shadowSettings','function shadowSettings').replace(/export\s*\{\s*snap\s*\};/,'')+'\nreturn {snap,shadowSettings};')(T);
const pins={runtime:gitBlob(runtime),model:gitBlob(model),quality:gitBlob(quality),v5:gitBlob(read('client/src/render/sky-v5-candidate.ts')),clearance:gitBlob(read('client/src/render/sky-v5-clearance-review.ts')),compiled: createHash('sha256').update(compiled).digest('hex')};
assert.equal(pins.v5,'0969c761bd4159cb119a98c2eb4c7b1e3fb5324b');assert.equal(pins.clearance,'03ffc7c8531dd6f59c752594dd755531b7b0eb3a');
const positions=[[0,0,0],[250.123,75,-430.222],[-600.2,-30,800.345],[1200.721,180,900.193]].map(a=>new T.Vector3(...a));
const times=Array.from({length:1440},(_,i)=>i/1440);const qualities=['medium','high','ultra'];let clock=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
const out={};
for(const [variant,create] of Object.entries({v5,clearance}))for(const gfx of [false,true])for(const q of qualities){
 const profile=profileFor(q,{software:false,saver:false});assert.ok(profile.shadows);const scene=new T.Scene(),rig=create(scene),shadow=rig.sun.shadow,cam=shadow.camera;
 // Same static tier settings as main.applyQuality; opt-in GraphicsArt.frame then applies its span and snap.
 shadow.mapSize.setScalar(q==='medium'?1024:2048);if(gfx){const v=shadowSettings(q,profile.soft);shadow.mapSize.setScalar(v.size);cam.left=cam.bottom=-v.span/2;cam.right=cam.top=v.span/2;shadow.bias=v.bias;shadow.normalBias=v.normalBias;}
 cam.updateProjectionMatrix();const span=cam.right-cam.left,texel=span/shadow.mapSize.x;
 const z={variant,gfx,q,span,map:shadow.mapSize.x,texel,cases:0,insideInset40:0,insideExact24x40:0,insideInset45:0,maxDirectionError:0,maxShiftTexels:0,maxDepthError:0,badTimes:{}};
 for(const t of times)for(const p of positions){clock+=1000/60;rig.update(t,p,q,'clear');const before=rig.sun.position.clone().sub(rig.sunTarget.position);if(gfx)snapLight(rig.sun);const after=rig.sun.position.clone().sub(rig.sunTarget.position);const delta=rig.sunTarget.position.clone().sub(p);z.maxDirectionError=Math.max(z.maxDirectionError,before.clone().normalize().distanceTo(after.clone().normalize()));z.maxDepthError=Math.max(z.maxDepthError,Math.abs(delta.dot(after.clone().normalize())));z.maxShiftTexels=Math.max(z.maxShiftTexels,delta.length()/texel);scene.updateMatrixWorld(true);shadow.updateMatrices(rig.sun);cam.updateMatrixWorld(true);
  const inside=(x,y,d)=>{const p2=new T.Vector3(x,y,d).applyQuaternion(cam.quaternion).add(p).project(cam);return [p2.x,p2.y,p2.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1+1e-7)};
  const box=(h,d)=>[-h,0,h].every(x=>[-h,0,h].every(y=>[-d,0,d].every(z=>inside(x,y,z))));
  const half=Math.min(24,span/2-texel);const a=box(half,40);z.cases++;z.insideInset40+=Number(a);z.insideExact24x40+=Number(box(24,40));z.insideInset45+=Number(box(half,45));if(!a){const k=String(Math.round(t*1440));z.badTimes[k]=(z.badTimes[k]||0)+1;}
 }
 out[`${variant}:${gfx?'gfx1':'default'}:${q}`]=z;
}
const policy=[];for(const q of ['low',...qualities])for(const software of [false,true])for(const saver of [false,true]){const p=profileFor(q,{software,saver});policy.push({q,software,saver,shadowEnabled:p.shadows,settingsEnabled:shadowSettings(q,p.soft).enabled});}
console.log(JSON.stringify({three:T.REVISION,pins,policy,out},null,2));if(Object.values(out).filter(x=>x.variant==='clearance').some(x=>x.insideInset40!==x.cases||x.maxDirectionError>1e-10||x.maxShiftTexels>Math.SQRT1_2+1e-8)||policy.some(x=>x.shadowEnabled!==x.settingsEnabled))process.exitCode=1;
