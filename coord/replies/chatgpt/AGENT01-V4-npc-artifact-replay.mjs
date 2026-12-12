import {readFileSync,writeFileSync} from 'node:fs';
import ts from '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js';
import * as T from 'three';
import {createStoryNpc as baseNpc} from './compiled/npc-view-liGyDj9d.js';
import {createStoryNpc as newNpc} from './compiled/npc-view-candidate.mjs';
import {animationGround,setAnimationGround} from './compiled/gear-meshes-aD1zCMD6.js';
import {NPC_IDS} from './client/src/mobs/npc-profiles.ts';
const src=readFileSync('client/src/story/bake.ts','utf8');
for(const [name,file] of [['baseline','bake-original.ts'],['candidate','bake.ts']]){
 let text=readFileSync('client/src/story/'+file,'utf8').replace("'../actors/grounding'","'./compiled/gear-meshes-aD1zCMD6.js'");
 writeFileSync(name+'.mjs',ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
}
const variants={baseline:{bake:(await import('./baseline.mjs')).bakeNpc,npc:baseNpc},candidate:{bake:(await import('./candidate.mjs')).bakeNpc,npc:newNpc}};
const profiles=[...NPC_IDS.map(id=>({id,label:id})),{id:'resident_fisher',label:'story_marta',overrides:{gender:'female',hairStyle:'bun'}},{id:'resident_fisher',label:'story_iva_shore',overrides:{gender:'female',hairStyle:'long',topColor:'#a8604f'}}];
const results=[];
for(const [variant,{bake,npc}] of Object.entries(variants)){
 for(const p of profiles){let q=0;const ground={heightAt(){q++;return 25},focus:{x:1000,z:1000},interest(){q++;return {x:1000,y:50,z:1000}}};setAnimationGround(ground);const cam=new T.PerspectiveCamera();cam.position.set(0,1.6,4);const n=npc(p.id,p.overrides);const scale=n.group.scale.x;const b=bake(n,cam);let maxGap=0,minGap=Infinity,maxScale=0,frames=0,heightOK=true;try{if(b){for(const floor of [-6,7,18]){b.group.position.set(11,floor,-7);b.group.rotation.y=.8;for(let i=0;i<60;i++){b.update(1/60,cam);b.group.updateWorldMatrix(true,true);const bounds=new T.Box3().setFromObject(b.group,true);const gap=bounds.min.y-floor;maxGap=Math.max(maxGap,Math.abs(gap));minGap=Math.min(minGap,gap);maxScale=Math.max(maxScale,Math.abs(b.group.scale.x-scale));heightOK&&=Number.isFinite(bounds.max.y-bounds.min.y)&&bounds.max.y-bounds.min.y>.5;frames++;}}}const pass=!!b&&maxScale<1e-6&&heightOK&&q===0&&animationGround()===ground&&(p.id==='keeper_iva'?minGap>.005&&maxGap<.3:maxGap<1e-5);results.push({variant,profile:p.label,pass,frames,q,maxGap,minGap,maxScale,buckets:b?.group.children.length});}finally{if(b)b.dispose();else n.dispose();setAnimationGround(undefined)}
 const v=npc(p.id,p.overrides);const visibilityCam=new T.PerspectiveCamera();let flips=0,last=true;for(let i=0;i<240;i++){visibilityCam.position.set(0,0,i%2?80.1:79.9);v.update(1/60,visibilityCam);if(v.group.visible!==last)flips++;last=v.group.visible;}results.push({variant,profile:p.label,visibility:true,pass:flips===0,flips});v.dispose();
 }
}
const totals={};for(const k of Object.keys(variants)){const a=results.filter(x=>x.variant===k);totals[k]={passed:a.filter(x=>x.pass).length,total:a.length,frames:a.reduce((s,x)=>s+(x.frames||0),0),visibilityFlips:a.reduce((s,x)=>s+(x.flips||0),0)}}console.log(JSON.stringify({three:T.REVISION,totals,results},null,2));if(totals.candidate.passed!==totals.candidate.total)process.exitCode=1;
