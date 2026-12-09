// CPU diagnostic of actual duplicated spatial water vertices at identical world XYZ.
// Compare the existing shader's mask/phase math under equal host inputs and footprint.
// Does not emulate screen derivatives, precision, engine material color or actual rendering.
import {waveSample,waveNormal} from './water-wave-model.mjs';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function shaderFoam(v,f){
 const band=(w,kx,kz,s,p)=>(1-smooth(.22,.55,f.footprint/w))*Math.sin(2*Math.PI*(kx*v.p[0]+kz*v.p[2])/w-f.time*s+p);
 const texture=.5+.28*band(.65,.8,.6,1.7,.3)+.16*band(.24,-.6,.8,2.3,1.2);
 return clamp(Math.min(1-smooth(.05,.35,v.depth),v.mask[0]/255)*(.35+.65*texture)*f.foam);
}
export function auditSharedWaterFrames(payload){
 const groups=new Map(),frames=[];
 for(const time of [0,5,30])for(const quality of [2,4,6])for(const footprint of [.01,.1])frames.push({time,quality,footprint,wind:.6,heading:.7,foam:.6});
 for(const b of payload.blocks.filter(b=>b.kind!=='terrain'))for(let i=0;i<b.positions.length/3;i++){
  const p=b.positions.slice(i*3,i*3+3),key=p.join(','),v={node:b.name,kind:b.kind,p,normal:b.normals.slice(i*3,i*3+3),color:b.colors.slice(i*3,i*3+3),depth:b.depth[i],flow:b.flow.slice(i*2,i*2+2),mask:b.masks.slice(i*4,i*4+4)};
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v);
 }
 const stat=()=>({pairs:0,sourceDifferent:0,samples:0,maxNormalDelta:0,maxFoamDelta:0,maxDepthDeltaM:0,maxColorDelta:0,maxFlowDelta:0,maxMaskDelta:0,example:null});
 const sameKind=stat(),crossKind=stat();let sharedPositions=0;
 const signature=v=>JSON.stringify([v.normal,v.color,v.depth,v.flow,v.mask]);
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const list of groups.values()){
  if(new Set(list.map(v=>v.node)).size<2)continue;
  sharedPositions++;
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const a=list[i],b=list[j];if(a.node===b.node)continue;
   const s=a.kind===b.kind?sameKind:crossKind;s.pairs++;
   if(signature(a)!==signature(b))s.sourceDifferent++;
   s.maxDepthDeltaM=Math.max(s.maxDepthDeltaM,Math.abs(a.depth-b.depth));s.maxColorDelta=Math.max(s.maxColorDelta,distance(a.color,b.color));s.maxFlowDelta=Math.max(s.maxFlowDelta,distance(a.flow,b.flow));s.maxMaskDelta=Math.max(s.maxMaskDelta,...a.mask.map((v,i)=>Math.abs(v-b.mask[i])));
   for(const f of frames){
    const normal=v=>waveNormal(v.normal,waveSample({...f,x:v.p[0],z:v.p[2],depth:v.depth})),nd=distance(normal(a),normal(b)),fd=Math.abs(shaderFoam(a,f)-shaderFoam(b,f));
    if(nd>s.maxNormalDelta||fd>s.maxFoamDelta)s.example={position:a.p,nodes:[a.node,b.node],time:f.time,quality:f.quality,footprint:f.footprint,normalDelta:nd,foamDelta:fd};
    s.maxNormalDelta=Math.max(s.maxNormalDelta,nd);s.maxFoamDelta=Math.max(s.maxFoamDelta,fd);s.samples++;
   }
  }
 }
 return {sharedPositions,frames:frames.length,sameKind,crossKind,scope:'Equal-input CPU diagnostic at exact shared XYZ only; excludes nonmatching seam vertices, derivatives, GPU precision and native renderer.'};
}
