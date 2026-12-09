import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMatrix} from './material-calibration-matrix.mjs';
import {mapShadowToe,compareShadowToe} from './shadow-toe-study.mjs';
import {luma,encodeSDR} from './display-tone-reference.mjs';
import {highlightChroma,hairFiberLobe} from './actor-highlight-study.mjs';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const span=v=>Math.max(...v)-Math.min(...v);
for(let r=0;r<=16;r++)for(let g=0;g<=16;g++)for(let b=0;b<=16;b++){
 const rgb=[r/16,g/16,b/16],q=highlightChroma(rgb);
 ok(q.every(x=>Number.isFinite(x)&&x>=0&&x<=1),'range');
 ok(Math.abs(luma(q)-luma(rgb))<1e-12,'luminance');
 ok(span(q)<=span(rgb)+1e-12,'nonexpanding chroma');
 ok(Math.abs(span(rgb))>1e-12||q.every((x,i)=>Math.abs(x-rgb[i])<1e-12),'neutral');
 if(luma(rgb)<=.28)ok(q.every((x,i)=>Math.abs(x-rgb[i])<1e-12),'shadow unchanged');
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)ok((q[i]-q[j])*(rgb[i]-rgb[j])>=-1e-12,'channel ordering');
}
let prior=1;
for(let i=0;i<=180;i++){
 const a=i*Math.PI/180,h=[Math.sin(a),Math.cos(a),0],t=[0,1,0],v=hairFiberLobe(t,h,.35);
 ok(v>=0&&v<=1,'bounded hair');
 ok(Math.abs(v-hairFiberLobe([0,-1,0],h,.35))<1e-12,'tangent sign');
 ok(hairFiberLobe(t,h,.35,{strength:0})===.35,'isotropic fallback');
 if(i<=90){ok(v>=prior-1e-12||i===0,'lobe increase');prior=v;}
}
ok(Math.abs(hairFiberLobe([0,1,0],[1,0,0],.35)-.6425)<1e-12,'cross fiber');
ok(Math.abs(hairFiberLobe([0,1,0],[0,1,0],.35)-.1925)<1e-12,'along fiber');
for(const fn of [()=>highlightChroma([1,2,0]),()=>highlightChroma([1,0,0],{start:.8,end:.2}),()=>hairFiberLobe([0,0,0],[1,0,0],.5),()=>hairFiberLobe([1,0,0],[0,1,0],2)]){
 let rejected=false;try{fn();}catch{rejected=true;}ok(rejected,'invalid rejected');
}
const rig=JSON.parse(readFileSync(new URL('../../../../data/art/native/m37-calibration-v1.json',import.meta.url),'utf8'));
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const rows=buildMatrix(rig,spec),matched=compareShadowToe(rows);
let changed=0,clippedBefore=0,clippedAfter=0;const summary=[];
for(let i=0;i<rows.length;i++){
 const row=rows[i],ev=matched[i].ev;let affected=0;
 for(const patch of row.patches){
  const before=[],after=[];
  for(const s of patch.samples){
   const p=mapShadowToe(s.scene,ev),q=highlightChroma(p),a=encodeSDR(p),b=encodeSDR(q);
   ok(Math.abs(luma(p)-luma(q))<1e-12,'matrix luma');
   ok(span(q)<=span(p)+1e-12,'matrix chroma');
   ok(q.every(x=>x>=0&&x<=1),'matrix range');
   if(a.some((x,j)=>x!==b[j])){changed++;affected++;}
   if(a.includes(255))clippedBefore++;
   if(b.includes(255))clippedAfter++;
   before.push(a);after.push(b);
  }
  if(row.condition==='noon'&&['skin-light','skin-dark','linen','leather'].includes(patch.id)){
   const med=p=>[0,1,2].map(j=>p.map(x=>x[j]).sort((a,b)=>a-b)[Math.floor(p.length/2)]);
   summary.push({id:patch.id,before:med(before),after:med(after)});
  }
 }
 summary.push({condition:row.condition,affected});
}
console.log(JSON.stringify({suite:'M37 actor highlight study',checks,changed,clippedBefore,clippedAfter,summary,visualAccepted:false,deviceAccepted:false}));
