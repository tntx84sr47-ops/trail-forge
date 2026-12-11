import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {upperGarmentCut,tailorUpperGarment} from '../src/render/gfx/hero-upper-garment-cut.mjs';
import {refineUpperSilhouette,buildUpperFinish} from '../src/render/gfx/hero-upper-garment-finish.mjs';
import {rebuildUpperCuffs} from '../src/render/gfx/hero-upper-cuffs.mjs';
import {upperMotionDelta,makeUpperMotionState,upperMotionStep} from '../src/render/gfx/hero-upper-motion.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../../data/art-manifest/'+n+'.json',import.meta.url)));
const s=buildUpperFinish(rebuildUpperCuffs(refineUpperSilhouette(tailorUpperGarment(upperGarmentCut(load('hero-connected-outfit'),load('hero-outfit-tailoring')),.5,25))));
const n=s.positions.length/3;assert.equal(n,2412);
const deltas=[],changed=new Set();let maxDelta=0,minRatio=Infinity,minDot=1,faces=0,protectedVertices=0;
for(let k=0;k<4;k++){
 const d=[];
 for(let i=0;i<n;i++){
  const [x,y,z]=s.positions.slice(i*3,i*3+3);
  let core=0;for(let j=0;j<4;j++)if(s.skinIndices[i*4+j]===0)core+=s.skinWeights[i*4+j];
  const v=upperMotionDelta(x,y,z,Math.max(0,Math.min(1,core)),k),len=Math.hypot(...v);
  assert.ok(Number.isFinite(len)&&len<=.02);
  if(len){changed.add(i);maxDelta=Math.max(maxDelta,len);}
  if(core<=.9||Math.abs(x)>=.24||y<=1.06||y>=1.47){assert.deepEqual(v,[0,0,0]);protectedVertices++;}
  d.push(...v);
 }
 const reps=new Map();for(let i=0;i<n;i++){const id=s.sourceIds[i],p=d.slice(i*3,i*3+3);if(reps.has(id))assert.ok(p.every((v,k)=>Math.abs(v-reps.get(id)[k])<1e-7));else reps.set(id,p);}
 deltas.push(d);
}
const cross=(p,ix)=>{const [a,b,c]=ix.map(i=>p.slice(i*3,i*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
for(const r of [0,.5,1])for(const l of [0,.5,1])for(const p of [-1,-.5,0,.5,1]){
 const weights=[r,l,Math.max(p,0),Math.max(-p,0)],q=s.positions.map((v,i)=>v+deltas.reduce((a,d,j)=>a+d[i]*weights[j],0));
 for(let i=0;i<s.indices.length;i+=3){
  const ix=s.indices.slice(i,i+3),a=cross(s.positions,ix),b=cross(q,ix),al=Math.hypot(...a),bl=Math.hypot(...b);
  if(al<1e-12)continue;
  const ratio=bl/al,dot=a.reduce((v,x,k)=>v+x*b[k],0)/(al*bl);
  assert.ok(Number.isFinite(ratio)&&ratio>.5&&dot>.7);minRatio=Math.min(minRatio,ratio);minDot=Math.min(minDot,dot);faces++;
 }
}
assert.ok(changed.size>0&&changed.size<n);assert.ok(protectedVertices>0);
let steps=0;const q=[0,0,Math.sin(.35),Math.cos(.35)],q2=[0,0,-Math.sin(.35),Math.cos(.35)];
for(const hz of [15,30,60,120]){
 const st=makeUpperMotionState();
 for(let i=0;i<hz*2;i++){const w=upperMotionStep(st,1/hz,'sprint',3.4,1,false,q,q2);assert.ok(w.every(x=>x>=0&&x<=1));steps++;}
 assert.ok(st.weights[0]>0&&st.weights[1]>0&&st.weights[2]>0);
 assert.deepEqual(upperMotionStep(st,1/hz,'sprint',3.4,1,true,q,q2),[0,0,0,0]);
 assert.deepEqual(upperMotionStep(st,1/hz,'attack',3.4,1,false,q,q2),[0,0,0,0]);
 assert.deepEqual(upperMotionStep(st,.5,'idle',0,0,false,q,q2),[0,0,0,0]);
}
console.log({vertices:n,changed:changed.size,maxDelta,protectedVertices,faces,minRatio,minDot,steps});
