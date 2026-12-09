// node data/art-manifest/npc-lid-exterior-audit-m4c.mjs [--strict]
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
const cases=[[0,0,0],[.21,.73,0],[.49,.49,0],[.89,.16,.5],[.96,.96,0],[1,1,0],[.37,.92,1]],rows=[];
for(const w of cases){
 const posed={...cut,p:cut.p.map((v,i)=>v+cut.d.reduce((s,d,k)=>s+d[i]*w[k],0)),d:[]},x=poseExterior(rest,posed,sides.map(s=>s.shell(w[s.side>0?0:1]))),d=adjacentAudit(x,[]),self=scanContactCoverage(x,[],triangleContact,transverse),base=scanContactCoverage(a,w,triangleContact,transverse);
 let patchEye=0;for(const s of sides)for(const dir of [[0,0],[11,-7],[-11,7]])patchEye+=surfacePairs({...x,ix:x.ix.slice(cut.ix.length)},prepareEye(gazeEye(s.eye,s.n.translation,...dir)),[]).pairs.size;
 const vis=[];if(w[0]===1&&w[1]===1)for(const s of sides)for(const cam of [[0,0],[18,12],[-18,-12]]){const v=cameraView(x,s.eye,...cam);vis.push(eyeVisibility(v.head,v.eye,[],{resolution:96}).visible);}
 rows.push({w,boundary:d.boundary,orient:d.orientation.length,nonmanifold:d.nonmanifold.length,deg:d.degenerate.length,fold:d.folded.size,patchEye,self:self.counts,baseline:base.counts,vis});
}
const strictPass=false; // Exterior only; interior thickness, closure, contacts and native acceptance unresolved.
console.log(JSON.stringify({sides:sides.map(s=>({side:s.side,removed:s.removed,jaw:s.jaw,outer:s.outer.length})),removed:all.size,faces:rest.ix.length/3,vertices:rest.p.length/3,rows,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
