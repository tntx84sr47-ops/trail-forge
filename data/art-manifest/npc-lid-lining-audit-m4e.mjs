// node data/art-manifest/npc-lid-lining-audit-m4e.mjs [--strict]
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
const pose=w=>poseExterior(rest,{...cut,p:cut.p.map((v,i)=>v+cut.d.reduce((s,d,k)=>s+d[i]*w[k],0)),d:[]},sides.map(s=>s.shell(w[s.side>0?0:1])));
const patchEye=(x,views)=>views.reduce((n,v)=>n+surfacePairs({...x,ix:x.ix.slice(cut.ix.length)},v,[]).pairs.size,0);
const fit=[[.04,.07,0],[.31,.19,0],[.62,.42,0],[.77,.87,0],[.98,.94,0],[.995,.995,0],[1,1,0],[.58,.84,.83]],fitViews=sides.flatMap(s=>[[-9,5],[9,-5],[-15,-8],[15,8],[0,12],[0,-12]].map(dir=>prepareEye(gazeEye(s.eye,s.n.translation,...dir)))),fitPoses=fit.map(pose);
const liftSearch=[.003,.00325,.0035,.00375,.004,.0045].map(lift=>{let hits=0,newSelf=0,fold=0;for(let i=0;i<fit.length;i++){const x=fitPoses[i],y=cornerLift(x,cut.p.length/3,{weights:fit[i],lift});hits+=patchEye(y,fitViews);const b=scanContactCoverage(x,[],triangleContact,transverse).pairs,c=scanContactCoverage(y,[],triangleContact,transverse).pairs;newSelf+=[...c.keys()].filter(k=>!b.has(k)).length;fold+=adjacentAudit(y,[]).folded.size;}return {lift,hits,newSelf,fold};});
const ws=[[.08,.12,0],[.26,.38,0],[.51,.66,0],[.83,.74,0],[.97,.985,0],[1,1,0],[.91,.42,.72]],views=sides.flatMap(s=>[[-12,4],[12,-4],[-16,9],[16,-9],[-4,14],[4,-14]].map(dir=>prepareEye(gazeEye(s.eye,s.n.translation,...dir)))),poses=ws.map(w=>cornerLift(pose(w),cut.p.length/3,{weights:w,lift:.00375}));
const rows=[];
for(const depth of [0,.00015,.00035,.00065]){
 let eye=0,lineEye=0,newSelf=0,fold=0,deg=0,ori=0,non=0,visible=0,visZero=0,boundary=0;
 for(let i=0;i<ws.length;i++){
  const x=poses[i],y=depth?addRimLining(x,cut.p.length/3,{depth}):x;
  eye+=patchEye(y,views);
  if(depth)for(const v of views)lineEye+=surfacePairs({...y,ix:y.lining},v,[]).pairs.size;
  const b=scanContactCoverage(x,[],triangleContact,transverse).pairs,c=scanContactCoverage(y,[],triangleContact,transverse).pairs;newSelf+=[...c.keys()].filter(k=>!b.has(k)).length;
  const d=adjacentAudit(y,[]);fold+=d.folded.size;deg+=d.degenerate.length;ori+=d.orientation.length;non+=d.nonmanifold.length;boundary=d.boundary;
  if(i===5)for(const s of sides)for(const dir of [[0,0],[12,-4],[-12,4]])for(const cam of [[0,0],[16,11],[-16,-11]]){const v=cameraView(y,gazeEye(s.eye,s.n.translation,...dir),...cam),n=eyeVisibility(v.head,v.eye,[],{resolution:96}).visible;visible+=n;visZero+=+(n===0);}
 }
 rows.push({depth,eye,lineEye,newSelf,fold,deg,ori,non,visible,visZero,boundary});
}
const strictPass=false; // Open posterior rim; residual eye contacts and optical leaks.
console.log(JSON.stringify({liftSearch,rows,strictPass},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
