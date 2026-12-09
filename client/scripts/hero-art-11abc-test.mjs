import assert from 'node:assert/strict';
import {sampleEdgeLinear,bridgeEdgeColors,srgbLinear} from '../src/render/gfx/hero-neck-calibration.mjs';
import {shoulderAnchorQuaternion,shoulderWeights} from '../src/render/gfx/hero-shoulder-anchor.mjs';
import {frontBinding,shirtPattern} from '../src/render/gfx/hero-shirt-pattern.mjs';
const rgba=Uint8Array.from([0,20,80,255,255,100,60,255,70,120,200,255,180,220,40,255]);
const sampled=sampleEdgeLinear([[.25,.75],[.75,.75],[.25,.25],[.75,.25],[.5,.5],[0,1],[1,0]],rgba,2,2);
for(let i=0;i<4;i++)assert.deepEqual(sampled[i],[0,1,2].map(c=>srgbLinear(rgba[i*4+c])));
for(let c=0;c<3;c++)assert.ok(Math.abs(sampled[4][c]-sampled.slice(0,4).reduce((s,p)=>s+p[c],0)/4)<1e-12);
assert.deepEqual(sampled[5],sampled[0]);assert.deepEqual(sampled[6],sampled[3]);
const edge=Array.from({length:46},(_,i)=>[.3+.1*Math.sin(i),.24+.05*Math.cos(i),.16]),base=[.4,.25,.18],colors=bridgeEdgeColors(base,edge,8);
let colorStates=0;for(let i=0;i<=8;i++)for(let j=0;j<=46;j++){const p=colors.slice((i*47+j)*3,(i*47+j+1)*3);assert.ok(p.every(v=>v>=0&&v<=1));if(i===0)assert.deepEqual(p,base);if(i===8)assert.ok(p.every((v,c)=>Math.abs(v-edge[j%46][c])<1e-12));colorStates++;}
let weights=0,poses=0,maxResidual=0;
for(let y=-.6;y<=.09;y+=.001)for(const elbow of [0,.25,.5,.75,1]){const w=shoulderWeights(y,elbow,true);assert.ok(w.every(v=>v>=-1e-12&&v<=1)&&Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12);assert.equal(w[1],elbow);if(y<=-.09)assert.equal(w[2],0);weights++;}
for(let a=-180;a<=180;a++)for(const axis of [[1,0,0],[0,1,0],[0,0,1]]){const h=a*Math.PI/360,q=[...axis.map(v=>v*Math.sin(h)),Math.cos(h)],v=shoulderAnchorQuaternion(q);assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12);const residual=Math.abs(q[3]*v[3]-q.slice(0,3).reduce((s,x,i)=>s+x*v[i],0));if(Math.abs(a)*Math.PI/180<=1.2)maxResidual=Math.max(maxResidual,Math.abs(1-residual));poses++;}
assert.ok(maxResidual<1e-12);
const points=[-.2,.1,-.1,.2,.1,-.1,.2,.6,-.1,-.2,.6,-.1,-.2,.1,.15,.2,.1,.15,.2,.6,.15,-.2,.6,.15],idx=[0,1,2,0,2,3,4,5,6,4,6,7],pattern=shirtPattern();
for(const p of pattern.points.filter(p=>p.angle===undefined)){const b=frontBinding(p.x,p.y,points,idx);assert.ok(b&&b.ids.every(i=>i>=4));const r=[0,1,2].map(c=>b.ids.reduce((s,id,j)=>s+points[id*3+c]*b.weights[j],0));assert.ok(Math.abs(r[0]-p.x)<1e-12&&Math.abs(r[1]-p.y)<1e-12&&Math.abs(r[2]-.15)<1e-12);}
const collarP=[],collarI=[],segments=64;for(const y of [.59,.65])for(let j=0;j<segments;j++){const a=j/segments*Math.PI*2;collarP.push(.08*Math.sin(a),y,.065*Math.cos(a));}
for(let j=0;j<segments;j++){const k=(j+1)%segments;collarI.push(j,k,j+segments,k,k+segments,j+segments);}
let collarStates=0;for(const p of pattern.points.filter(p=>p.angle!==undefined)){const b=frontBinding(p.x,p.y,collarP,collarI,p.angle);assert.ok(b);const r=[0,1,2].map(c=>b.ids.reduce((s,id,j)=>s+collarP[id*3+c]*b.weights[j],0));assert.ok(Math.abs(r[0]*Math.cos(p.angle)-r[2]*Math.sin(p.angle))<1e-12&&Math.abs(r[1]-p.y)<1e-12&&r[0]*Math.sin(p.angle)+r[2]*Math.cos(p.angle)>.06);collarStates++;}
assert.equal(collarStates,196);
assert.ok(pattern.indices.every(i=>i>=0&&i<pattern.points.length));assert.equal(frontBinding(1,1,points,idx),null);
console.log({colorStates,weights,poses,maxResidual,collarStates,patternVertices:pattern.points.length,patternTriangles:pattern.indices.length/3});
