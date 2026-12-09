// node data/art-manifest/npc-lid-refined-audit-m4e.mjs [--strict]
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs,transverse} from './npc-eye-surface-m3l.mjs';
import {lidTopology} from './npc-lid-articulation-m3n.mjs';
import {gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {lidShell} from './npc-lid-shell-m3z.mjs';
import {fitShellRim} from './npc-lid-rim-fit-m4a.mjs';
import {patchBoundary,growPatch,withoutPatch} from './npc-lid-patch-boundary-m4b.mjs';
import {adjacentAudit} from './npc-adjacent-fold-audit-m3x.mjs';
import {triangleContact} from './npc-contact-classify-m3s.mjs';
import {scanContactCoverage} from './npc-contact-scan-m3s.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
import {faceComponents,connectExterior,poseExterior} from './npc-lid-exterior-bridge-m4c.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const h=readMesh(read('./hero-portable-head.gltf'),0),a=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=lidTopology(h),ed=read('./hero-portable-eyes.gltf'),all=new Set(),sides=[];
for(const n of ed.nodes){
 const side=Math.sign(n.translation[0]),eye=readMesh(ed,n.mesh,n.translation),lm=top.pairs[side>0?0:1].map(([u,l])=>[top.p[u],top.p[l]]),rest=lidShell(eye,n.translation,lm,{radiusScale:.8}),views=[[0,0],[-15,0],[15,0],[0,10],[0,-10]].map(g=>gazeEye(eye,n.translation,...g));
 const shell=w=>fitShellRim(lidShell(eye,n.translation,lm,{blink:w,radiusScale:.8}),rest,lm,views);
 const seeds=new Set();for(const w of [0,.17,.43,.71,.94,1]){const s=shell(w);for(const k of ['upper','lower'])for(const id of surfacePairs(a,prepareEye(s[k]),side>0?[w,0,0]:[0,w,0]).faceIds)seeds.add(id);}
 const jaw=f=>a.ix.slice(3*f,3*f+3).some(i=>a.d[2].slice(3*i,3*i+3).some(v=>v!==0));
 const r4=new Set([...growPatch(a,seeds,4)].filter(f=>!jaw(f))),remove=new Set([...r4,...faceComponents(a,r4,top.ids).slice(1).flat()]),b=patchBoundary(a,remove);
 for(const i of remove)all.add(i);sides.push({side,n,eye,shell,outer:b.loops[0].map(g=>top.groups[g][0]),removed:remove.size,jaw:[...remove].filter(jaw).length});
}
const cut=withoutPatch(a,all);let rest={...cut,d:[]};for(const x of sides){const s=x.shell(0);rest=connectExterior(rest,x.outer,s.upper,s.lower);}

import {cornerLift} from './npc-lid-corner-clearance-m4d.mjs';
import {addRimLining} from './npc-lid-rim-lining-m4e.mjs';
import {refineRim} from './npc-lid-refined-lining-m4e.mjs';
const ws=[[.06,.14,0],[.29,.41,0],[.57,.33,0],[.81,.62,0],[.95,.92,0],[1,1,0],[.69,.81,.56]],dirs=[[-17,5],[17,-5],[-8,-13],[8,13],[-3,16],[3,-16]],rows=[];
for(const w of ws){
 const pose=poseExterior(rest,{...cut,p:cut.p.map((v,i)=>v+cut.d.reduce((s,d,k)=>s+d[i]*w[k],0)),d:[]},sides.map(s=>s.shell(w[s.side>0?0:1])));
 const old=addRimLining(cornerLift(pose,cut.p.length/3,{weights:w,lift:.00375}),cut.p.length/3),y=refineRim(pose,cut.p.length/3,w,cornerLift,addRimLining);
 let before=0,after=0,added=0,lining=0;
 for(const s of sides)for(const dir of dirs){const v=prepareEye(gazeEye(s.eye,s.n.translation,...dir)),x=surfacePairs({...old,ix:old.ix.slice(cut.ix.length)},v,[]).pairs,z=surfacePairs({...y,ix:y.ix.slice(cut.ix.length)},v,[]).pairs;before+=x.size;after+=z.size;added+=[...z].filter(k=>!x.has(k)).length;lining+=surfacePairs({...y,ix:y.lining},v,[]).pairs.size;}
 const b=scanContactCoverage(old,[],triangleContact,transverse).pairs,c=scanContactCoverage(y,[],triangleContact,transverse).pairs,d=adjacentAudit(y,[]);
 const vis=[];if(w[0]===1&&w[1]===1)for(const s of sides)for(const dir of [[0,0],[8,13],[-8,-13]])for(const cam of [[0,0],[13,15],[-13,-15]]){const e=gazeEye(s.eye,s.n.translation,...dir),v=cameraView(old,e,...cam),z=cameraView(y,e,...cam);vis.push([eyeVisibility(v.head,v.eye,[],{resolution:96}).visible,eyeVisibility(z.head,z.eye,[],{resolution:96}).visible]);}
 rows.push({w,before,after,added,lining,self:[b.size,c.size],newSelf:[...c.keys()].filter(k=>!b.has(k)),fold:d.folded.size,deg:d.degenerate.length,ori:d.orientation.length,non:d.nonmanifold.length,vis});
}
const strictPass=false;
console.log(JSON.stringify({rows,strictPass,blockers:['Other tested gaze set still has four exterior contacts','Residual optical leaks','Open lining','Oversized facial cut','Native acceptance unverified']},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
