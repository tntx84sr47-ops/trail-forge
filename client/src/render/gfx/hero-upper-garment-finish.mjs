import {frontBinding} from './hero-shirt-pattern.mjs';
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
/** Coherent front/back silhouette, protected waist, collar and arm attachments. */
export function refineUpperSilhouette(cut){
 const positions=cut.positions.slice();
 for(let i=0;i<positions.length;i+=3){
  const [x,y,z]=positions.slice(i,i+3),m=smooth((y-1.055)/.13)*smooth((1.53-y)/.12)*(1-smooth((Math.abs(x)-.17)/.13)),front=smooth((z-.025)/.10),back=smooth((-z-.03)/.10);
  positions[i]=x*(1+.035*m);positions[i+2]=z-m*(.041*front-.019*back);
 }
 return {...cut,positions};
}
/** Real geometry for a narrow placket, wood buttons, stitch strips, and a
 * continuous neckline binding. Each new vertex follows the same five bones.
 * No detached decorative primitives or change to the source shirt indices. */
export function buildUpperFinish(cut){
 const {positions,uv,indices,skinIndices,skinWeights,sourceIds,shade}=cut;
 const out={positions:positions.slice(),uv:uv.slice(),indices:indices.slice(),skinIndices:skinIndices.slice(),skinWeights:skinWeights.slice(),sourceIds:sourceIds.slice(),shade:shade.slice(),tone:Array(sourceIds.length).fill('base')};
 const original=sourceIds.length,firstID=Math.max(...sourceIds)+1;
 const add=(p,tex,ids,weights,tone)=>{
  const j=out.positions.length/3,acc=[0,0,0,0,0];out.positions.push(...p);out.uv.push(...tex);out.shade.push(1);out.tone.push(tone);out.sourceIds.push(firstID+j-original);
  for(let k=0;k<ids.length;k++)for(let h=0;h<4;h++)acc[skinIndices[ids[k]*4+h]]+=weights[k]*skinWeights[ids[k]*4+h];
  const sorted=acc.map((w,id)=>[id,w]).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=sorted.reduce((s,p)=>s+p[1],0);
  for(const [id,w] of sorted){out.skinIndices.push(id);out.skinWeights.push(w/sum);}return j;
 };
 const sample=(x,y,offset,tone)=>{const b=frontBinding(x,y,positions,indices);if(!b)throw Error('upper pattern outside fabric');
  const p=[0,0,0],tex=[0,0];for(let i=0;i<3;i++){const id=b.ids[i],w=b.weights[i];for(let k=0;k<3;k++)p[k]+=positions[id*3+k]*w;for(let k=0;k<2;k++)tex[k]+=uv[id*2+k]*w;}p[2]+=offset;return add(p,tex,b.ids,b.weights,tone);
 };
 const strip=(x0,x1,y0,y1,rows,offset,tone)=>{
  const first=out.positions.length/3;for(let i=0;i<=rows;i++){const y=y0+(y1-y0)*i/rows;sample(x0,y,offset,tone);sample(x1,y,offset,tone);if(i<rows){const k=first+i*2;out.indices.push(k,k+1,k+2,k+1,k+3,k+2);}}
 };
 strip(-.020,.020,1.075,1.485,48,.0024,'placket');
 for(const s of [-1,1]){
  strip(s*.016-.0014,s*.016+.0014,1.083,1.477,40,.0036,'edge');
  for(let i=0;i<38;i++){const y=1.09+i*.010;strip(s*.016-.00065,s*.016+.00065,y,y+.004,1,.0043,'thread');}
 }
 for(const y of [1.14,1.225,1.31,1.395,1.465]){
  const center=sample(0,y,.008,'button'),start=out.positions.length/3;
  for(let i=0;i<16;i++){const a=i*Math.PI/8;sample(.0066*Math.cos(a),y+.0066*Math.sin(a),.005,'button');}
  for(let i=0;i<16;i++)out.indices.push(center,start+i,start+(i+1)%16);
 }
 const patternVertices=out.positions.length/3-original,patternTriangles=out.indices.length/3-indices.length/3;
 // Bound neckline tape: use the actual welded edge, with a narrow strip
 // towards interior neighbors; no cylindrical collar floating above the shirt.
 const loop=cut.loops.neck.ids,edgeSet=new Set(loop),representative=new Map(),adj=new Map();
 for(let i=0;i<sourceIds.length;i++){representative.set(sourceIds[i],i);adj.set(sourceIds[i],new Set());}
 for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3).map(j=>sourceIds[j]);for(let j=0;j<3;j++){adj.get(ids[j]).add(ids[(j+1)%3]);adj.get(ids[j]).add(ids[(j+2)%3]);}}
 const start=out.positions.length/3;
 for(const id of loop){
  const i=representative.get(id),p=positions.slice(i*3,i*3+3),near=[...adj.get(id)].filter(k=>!edgeSet.has(k)).map(k=>representative.get(k));
  if(!near.length)throw Error('neck tape has no interior neighbor');
  const center=[0,1,2].map(k=>near.reduce((s,j)=>s+positions[j*3+k],0)/near.length),length=Math.hypot(...center.map((v,k)=>v-p[k])),w=Math.min(.65,.014/Math.max(1e-8,length));
  const radial=[p[0],0,p[2]-.016],l=Math.hypot(...radial)||1;
  const offset=radial.map(v=>v/l*.002);
  add(p.map((v,k)=>v+offset[k]),uv.slice(i*2,i*2+2),[i],[1],'edge');
  const ids=[i,...near],weights=[1-w,...near.map(()=>w/near.length)];
  add(p.map((v,k)=>v+(center[k]-v)*w+offset[k]),uv.slice(i*2,i*2+2),ids,weights,'placket');
 }
 for(let i=0;i<loop.length;i++){const j=(i+1)%loop.length,a=start+i*2,b=start+j*2;out.indices.push(a,b,a+1,b,b+1,a+1);}
 return {...out,patternVertices,patternTriangles,collarVertices:loop.length*2,collarTriangles:loop.length*2};
}
