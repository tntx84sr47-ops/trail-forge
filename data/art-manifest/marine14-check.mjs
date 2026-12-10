import assert from 'node:assert/strict';
import {marineRopeStudy,fixedRopeSpan} from './marine14-rope.mjs';
import {ropeTube} from './marine14-tube.mjs';
export function auditMarine14(doc){
 let checks=0,rows=[],maxError=0,maxLengthError=0,minY=Infinity;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const mode of ['moor','net'])for(const span of [.55,.85,1.1,1.4])for(const slack of [.08,.18,.28,.4])for(const effort of [0,.5,1]){
 const s=marineRopeStudy(doc,{mode,span,slack,effort});let accepted=0;const rejected={};
 for(let i=0;i<=60;i++){const f=s.sample(i/60);if(!f.ok){rejected[f.reason]=(rejected[f.reason]||0)+1;continue;}accepted++;
 maxLengthError=Math.max(maxLengthError,Math.abs(f.length-f.ropeLength));check(Math.abs(f.length-f.ropeLength)<1e-9,'fixed length');check(dist(f.points.at(-1),f.anchor)<1e-9,'anchor');check(dist(f.points[0],f.hands[0].target)<1e-9&&dist(f.points[1],f.hands[1].target)<1e-9,'hand rope nodes');check(f.straightness<=1+1e-9&&f.straightness>=0,'straightness');minY=Math.min(minY,f.minY);
 for(const c of [...f.hands,...f.feet]){const e=dist(c.actual,c.target);maxError=Math.max(maxError,e);check(e<1e-8,'reference contacts');}for(const [j,n] of f.pose.entries()){check(n.t.every(Number.isFinite)&&Math.abs(Math.hypot(...n.q)-1)<1e-8,'unit pose');if(doc.nodes[j].name!=='core')check(JSON.stringify(n.t)===JSON.stringify(doc.nodes[j].translation||[0,0,0]),'no stretch');}}
 rows.push({mode,span,slack,effort,accepted,rejected});}
 let meshes=0,maxTriangles=0;for(const mode of ['moor','net'])for(const lod of ['near','mid']){const segments=lod==='near'?12:6,sides=lod==='near'?6:4,s=marineRopeStudy(doc,{mode,slack:mode==='moor'?.18:.4,segments});
 for(let i=0;i<=240;i++){const f=s.sample(i/240);check(f.ok,'dense nominal');const m=ropeTube(f.points,{sides});meshes++;maxTriangles=Math.max(maxTriangles,m.triangles);check(m.triangles===2*sides*(f.points.length-1),'budget');check(Math.abs(m.length-f.ropeLength)<1e-9,'tube arc');check(m.positions.every(Number.isFinite)&&m.uv.every(Number.isFinite),'finite buffer');for(let j=0;j<m.positions.length;j+=9){const p=m.positions.slice(j,j+3),q=m.positions.slice(j+3,j+6),r=m.positions.slice(j+6,j+9),u=q.map((x,k)=>x-p[k]),v=r.map((x,k)=>x-p[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...n);check(d>1e-10,'triangle area');const mean=[0,0,0];for(let k=0;k<3;k++){const normal=m.normals.slice(j+k*3,j+k*3+3);check(Math.abs(Math.hypot(...normal)-1)<1e-9,'unit normal');for(let l=0;l<3;l++)mean[l]+=normal[l];}check(n.reduce((s,x,k)=>s+x*mean[k],0)>0,'mean normal orientation');}}
 }
 check(!fixedRopeSpan([0,0,0],[1,0,0],.9).ok,'overextended rejected');check(!fixedRopeSpan([0,0,0],[0,1,0],1.2).ok,'vertical ambiguous rejected');
 const summary=['moor','net'].map(mode=>{const a=rows.filter(r=>r.mode===mode);return {mode,cases:a.length,complete:a.filter(r=>r.accepted===61).length,accepted:a.reduce((s,r)=>s+r.accepted,0),frames:a.length*61}});
 console.log('MARINE-14 audit',{checks,maxError,maxLengthError,minY,summary,meshes,maxTriangles});return {checks,summary,rows};
}

if(typeof process!=='undefined'&&process.argv[1]){const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');const b=await readFile(process.argv[2]);const sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!=='c343cb865887a248614cc2e1e235a1938fbd779b')throw Error('hero blob mismatch');auditMarine14(JSON.parse(b));}
