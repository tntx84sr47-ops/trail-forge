// node data/art-manifest/npc-lid-rim-audit-m4a.mjs [--strict]
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {lidTopology} from './npc-lid-articulation-m3n.mjs';
import {adjacentAudit} from './npc-adjacent-fold-audit-m3x.mjs';
import {gazeEye,cameraView} from './npc-gaze-replay-m3o.mjs';
import {lidShell} from './npc-lid-shell-m3z.mjs';
import {fitShellRim,rimDepthError} from './npc-lid-rim-fit-m4a.mjs';
import {eyeVisibility} from './npc-eye-visibility-m3n.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const h=readMesh(read('./hero-portable-head.gltf'),0),head=readMesh(read('./hero-portable-head-repaired.gltf'),0),top=lidTopology(h),doc=read('./hero-portable-eyes.gltf');
const stats={gaze:0,eyeBefore:0,eyeAfter:0,newEye:0,meshChecks:0,topologyFail:0,folds:0,shellPair:0,faceBefore:0,faceAfter:0,faceCases:0,faceRows:[],errors:[],closure:[]};
for(const n of doc.nodes){
 const eye=readMesh(doc,n.mesh,n.translation),lm=top.pairs[n.translation[0]>0?0:1].map(([u,l])=>[top.p[u],top.p[l]]),rest=lidShell(eye,n.translation,lm,{radiusScale:.8}),fitViews=[[0,0],[-15,0],[15,0],[0,10],[0,-10]].map(g=>gazeEye(eye,n.translation,...g)),views=[[-13,6],[13,-6],[-7,-11],[7,11],[2,14],[-2,-14]].map(g=>prepareEye(gazeEye(eye,n.translation,...g)));
 stats.errors.push({before:rimDepthError(rest,lm),after:rimDepthError(fitShellRim(rest,rest,lm,fitViews),lm)});
 for(const blink of [0,.17,.43,.71,.94,1]){
  const s=lidShell(eye,n.translation,lm,{blink,radiusScale:.8}),t=fitShellRim(s,rest,lm,fitViews);let fb=0,fa=0;
  const weights=n.translation[0]>0?[blink,0,0]:[0,blink,0];
  const posed={...head,p:head.p.map((v,i)=>head.d.reduce((q,d,k)=>q+d[i]*weights[k],v)),d:[]};
  const local={...posed,ix:posed.ix.filter((_,i)=>{const f=Math.floor(i/3)*3;return posed.ix.slice(f,f+3).some(j=>Math.abs(posed.p[j*3]-n.translation[0])<.035&&Math.abs(posed.p[j*3+1]-n.translation[1])<.035&&posed.p[j*3+2]>.11);})};
  const hp=prepareEye(local);
  for(const k of ['upper','lower']){
   const m=t[k],a=adjacentAudit(m,[]);stats.meshChecks++;stats.topologyFail+=+(a.boundary!==0||a.orientation.length!==0||a.nonmanifold.length!==0||a.degenerate.length!==0);stats.folds+=a.folded.size;
   for(const v of views){const b=surfacePairs(s[k],v,[]).pairs,c=surfacePairs(m,v,[]).pairs;stats.gaze++;stats.eyeBefore+=b.size;stats.eyeAfter+=c.size;stats.newEye+=[...c].filter(k=>!b.has(k)).length;}
   fb+=surfacePairs(s[k],hp,[]).pairs.size;fa+=surfacePairs(m,hp,[]).pairs.size;stats.faceCases++;
  }
  stats.faceBefore+=fb;stats.faceAfter+=fa;stats.faceRows.push({side:Math.sign(n.translation[0]),blink,before:fb,after:fa});stats.shellPair+=surfacePairs(t.upper,prepareEye(t.lower),[]).pairs.size;
  if(blink===1){
   const combined={p:[...t.upper.p,...t.lower.p],ix:[...t.upper.ix,...t.lower.ix.map(j=>j+t.upper.p.length/3)],d:[]};
   for(const g of [[0,0],[-13,6],[13,-6]])for(const cam of [[0,0],[18,12],[-18,-12]]){
    const e=gazeEye(eye,n.translation,...g),v=cameraView(combined,e,...cam);stats.closure.push({side:Math.sign(n.translation[0]),g,cam,visible:eyeVisibility(v.head,v.eye,[],{resolution:96}).visible});
   }
  }
 }
}
const strictPass=stats.eyeAfter===0&&stats.topologyFail===0&&stats.folds===0&&stats.shellPair===0&&stats.faceAfter===0&&stats.closure.every(x=>x.visible===0);
console.log(JSON.stringify({stats,strictPass,limitations:'Unsewn standalone shells; local head patch diagnostic, sampled transverse contacts, projected depth only.'},null,2));
if(process.argv.includes('--strict')&&!strictPass)process.exitCode=1;
