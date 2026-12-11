// Run: node data/art-manifest/horse-body-morph-audit.mjs
import {readFileSync} from 'node:fs';
import {createHorseSecondaryBaker} from './horse-secondary-bake.mjs';
import {createManeBaker} from './horse-mane-bake.mjs';
import {createHorseBodyMorph} from './horse-body-morph.mjs';
function auditBody(make,create,mane,docs){
 const api=make(),baker=create(api),assert=(x,m)=>{if(!x)throw Error(m);},add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=x=>Math.hypot(...x);
 const stats={variants:0,morphTargets:5,weightFrames:0,triangleStates:0,minAreaRatio:1,maxAreaRatio:1,minFaceNormalDot:1,maxNormalLengthError:0,maxMorphM:{},affectedVertices:{},maxAddedBytes:0,maxLODWeightDifference:0,maxLoopWeightDifference:0,protectedVertexDisplacementM:0,invalidRejected:0},tracks={};
 for(const raw of docs){const d=mane(api).bake(api.bake(raw,{preset:'mounted'})),b=api.bytes(d),o=baker.bake(d),bb=api.bytes(o),mesh=o.meshes[0],detail=d.asset.extras.detail;stats.variants++;stats.maxAddedBytes=Math.max(stats.maxAddedBytes,bb.length-b.length);assert(b.every((v,i)=>v===bb[i]),'source bytes changed');for(const k of ['nodes','skins','materials','scenes'])assert(JSON.stringify(d[k])===JSON.stringify(o[k]),'protected structure changed');
  const read=i=>api.read(o,bb,i),names=mesh.extras.targetNames;stats.affectedVertices[detail]={};
  for(let pi=0;pi<mesh.primitives.length;pi++){const p=mesh.primitives[pi],orig=d.meshes[0].primitives[pi],vs=read(p.attributes.POSITION),ns=read(p.attributes.NORMAL),ix=read(p.indices).flat(),delta=p.targets.map(t=>read(t.POSITION)),nd=p.targets.map(t=>read(t.NORMAL));assert(p.targets.length===5&&JSON.stringify(p.attributes)===JSON.stringify(orig.attributes)&&p.indices===orig.indices,'base mesh changed');
   for(let k=0;k<5;k++){const max=Math.max(...delta[k].map(len)),affected=delta[k].filter(x=>len(x)>1e-9).length;stats.maxMorphM[names[k]]=Math.max(stats.maxMorphM[names[k]]||0,max);if(pi===0)stats.affectedVertices[detail][names[k]]=affected;else stats.protectedVertexDisplacementM=Math.max(stats.protectedVertexDisplacementM,max);assert(delta[k].length===vs.length&&nd[k].length===vs.length,'target count');}
   for(const weights of [[1,0,0,0,0],[0,1,0,0,0],[0,0,1,0,0],[0,0,0,1,0],[0,0,0,0,1],[1,1,1,1,1]]){const deformed=vs.map((v,i)=>weights.reduce((q,w,k)=>add(q,mul(delta[k][i],w)),v));for(let i=0;i<vs.length;i++){const n=weights.reduce((q,w,k)=>add(q,mul(nd[k][i],w)),ns[i]);stats.maxNormalLengthError=Math.max(stats.maxNormalLengthError,Math.abs(len(n)-1));}
    for(let i=0;i<ix.length;i+=3){const [a,b,c]=ix.slice(i,i+3),u=cross(sub(vs[b],vs[a]),sub(vs[c],vs[a])),v=cross(sub(deformed[b],deformed[a]),sub(deformed[c],deformed[a]));if(len(u)<1e-12)continue;const ratio=len(v)/len(u),cos=dot(u,v)/(len(u)*len(v));stats.triangleStates++;stats.minAreaRatio=Math.min(stats.minAreaRatio,ratio);stats.maxAreaRatio=Math.max(stats.maxAreaRatio,ratio);stats.minFaceNormalDot=Math.min(stats.minFaceNormalDot,cos);}
   }
  }
  for(const a of o.animations){const c=a.channels.at(-1),s=a.samplers[c.sampler],ts=read(s.input),ws=read(s.output).flat();assert(c.target.path==='weights'&&ws.length===ts.length*5&&ws.every(x=>x>=0&&x<=1),'invalid weight channel');stats.weightFrames+=ts.length;for(let k=0;k<5;k++)stats.maxLoopWeightDifference=Math.max(stats.maxLoopWeightDifference,Math.abs(ws[k]-ws[ws.length-5+k]));if(detail==='near')tracks[a.name]=ws;else for(let i=0;i<ws.length;i++)stats.maxLODWeightDifference=Math.max(stats.maxLODWeightDifference,Math.abs(ws[i]-tracks[a.name][i]));if(a.name!=='BreathIdle'){const orig=d.animations.find(x=>x.name===a.name);assert(JSON.stringify(a.channels.slice(0,-1))===JSON.stringify(orig.channels)&&JSON.stringify(a.samplers.slice(0,-1))===JSON.stringify(orig.samplers),'old clip changed');}}
  let bad=false;try{baker.bake(o);}catch{bad=true;}assert(bad,'double bake accepted');stats.invalidRejected++;
 }
 assert(Object.values(stats.maxMorphM).every(x=>x>.002&&x<.03)&&stats.protectedVertexDisplacementM===0&&stats.minAreaRatio>.7&&stats.maxAreaRatio<1.4&&stats.minFaceNormalDot>.9&&stats.maxNormalLengthError<.02&&stats.maxLODWeightDifference===0&&stats.maxLoopWeightDifference===0,'body morph regression');return stats;
}
const docs=['near','mid'].map(s=>JSON.parse(readFileSync(new URL('./horse-portable-'+s+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditBody(createHorseSecondaryBaker,createHorseBodyMorph,createManeBaker,docs),null,2));
