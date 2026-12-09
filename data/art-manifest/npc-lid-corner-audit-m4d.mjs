// node data/art-manifest/npc-lid-corner-audit-m4d.mjs [--strict]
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
const pose=w=>poseExterior(rest,{...cut,p:cut.p.map((v,i)=>v+cut.d.reduce((s,d,k)=>s+d[i]*w[k],0)),d:[]},sides.map(s=>s.shell(w[s.side>0?0:1])));
const fit=[[0,0,0],[.21,.73,0],[.49,.49,0],[.89,.16,.5],[.96,.96,0],[1,1,0],[.37,.92,1]],fitPoses=fit.map(pose),fitViews=sides.flatMap(s=>[[0,0],[11,-7],[-11,7]].map(dir=>prepareEye(gazeEye(s.eye,s.n.translation,...dir))));
const patchEye=(x,views)=>views.reduce((n,v)=>n+surfacePairs({...x,ix:x.ix.slice(cut.ix.length)},v,[]).pairs.size,0);
const fitSweep=[0,.001,.002,.003,.004,.006].map(lift=>({lift,hits:fitPoses.reduce((n,x,i)=>n+patchEye(cornerLift(x,cut.p.length/3,{lift,closure:0,weights:fit[i]}),fitViews),0)}));
const closureSweep=[0,.00004,.000055,.000059,.00008,.00012].map(closure=>{
 const x=cornerLift(fitPoses[5],cut.p.length/3,{closure,weights:fit[5]});
 const visible=[];for(const s of sides)for(const cam of [[0,0],[18,12],[-18,-12]]){const v=cameraView(x,s.eye,...cam);visible.push(eyeVisibility(v.head,v.eye,[],{resolution:96}).visible);}
 return {closure,visible,self:scanContactCoverage(x,[],triangleContact,transverse).counts,eye:patchEye(x,fitViews)};
});
const held=[[.04,.07,0],[.31,.19,0],[.62,.42,0],[.77,.87,0],[.98,.94,0],[.995,.995,0],[1,1,0],[.58,.84,.83]],views=sides.flatMap(s=>[[-9,5],[9,-5],[-15,-8],[15,8],[0,12],[0,-12]].map(dir=>prepareEye(gazeEye(s.eye,s.n.translation,...dir))));
const rows=[];
for(const w of held){
 const x=pose(w),y=cornerLift(x,cut.p.length/3,{weights:w});
 const ss=[x,y].map(z=>scanContactCoverage(z,[],triangleContact,transverse).pairs),aa=[x,y].map(z=>adjacentAudit(z,[]));
 const row={w,eye:[patchEye(x,views),patchEye(y,views)],self:ss.map(s=>s.size),newSelf:[...ss[1].keys()].filter(k=>!ss[0].has(k)),fold:aa.map(d=>d.folded.size),deg:aa[1].degenerate.length,orient:aa[1].orientation.length,nonmanifold:aa[1].nonmanifold.length,boundary:aa[1].boundary};
 if(w[0]===1&&w[1]===1){const vis=[];for(const s of sides)for(const g of [[0,0],[9,-5],[-9,5]])for(const cam of [[0,0],[20,9],[-20,-9]]){const e=gazeEye(s.eye,s.n.translation,...g),p=cameraView(x,e,...cam),q=cameraView(y,e,...cam);vis.push([eyeVisibility(p.head,p.eye,[],{resolution:96}).visible,eyeVisibility(q.head,q.eye,[],{resolution:96}).visible]);}row.closure=vis;}
 rows.push(row);
}
const strictPass=false; // Remaining eye contacts and optical leaks, exterior only.
console.log(JSON.stringify({fitSweep,closureSweep,rows,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
