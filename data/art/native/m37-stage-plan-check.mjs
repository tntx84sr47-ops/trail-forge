import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stagePlan} from './m37-stage-plan.mjs';
const manifest=JSON.parse(readFileSync(new URL('./m37-integration-package.json',import.meta.url),'utf8'));
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const plan=stagePlan(manifest);ok(plan.length===manifest.nativeFiles.length,'all files');
for(let i=0;i<plan.length;i++){ok(plan[i].source===manifest.nativeFiles[i].source,'source exact');ok(plan[i].destination==='godot/'+manifest.nativeFiles[i].destination,'destination exact');}
const f=manifest.nativeFiles[0];
for(const bad of [null,{}, {...manifest,schema:2},{...manifest,nativeFiles:[]},{...manifest,nativeFiles:[f,f]},...['../world.gd','scripts/world.gd','/tmp/m37-light-sampler.gd','scripts/../m37-light-sampler.gd','scripts\\m37-light-sampler.gd','scripts/m37-other.gd','scripts/m37-light-sampler.gd/'].map(destination=>({...manifest,nativeFiles:[{...f,destination}]})),...['../m37-light-sampler.gd','/data/art/native/m37-light-sampler.gd','data/art/native/../native/m37-light-sampler.gd','data/art/native/evil.gd'].map(source=>({...manifest,nativeFiles:[{...f,source}]}))]){
 let fail=false;try{stagePlan(bad);}catch{fail=true;}ok(fail,'invalid manifest rejected');
}
console.log(JSON.stringify({suite:'M37 staging plan',checks,files:plan.length,synthetic:true,visualAccepted:false,deviceAccepted:false}));
