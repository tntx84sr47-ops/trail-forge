// M3k optional repaired portrait GLTF, preserve original geometry and metadata.
import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
import {decodePortrait} from './npc-portable-identity.mjs';
import {repairFaceMorph,certifyFaceMorphs} from './npc-facial-repair.mjs';
const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decode(s){const a=[];for(let i=0;i<s.length;i+=4){const x=abc.indexOf(s[i]),y=abc.indexOf(s[i+1]),z=abc.indexOf(s[i+2]),w=abc.indexOf(s[i+3]),v=(x<<18)|(y<<12)|((z<0?0:z)<<6)|(w<0?0:w);a.push(v>>>16&255);if(z>=0)a.push(v>>>8&255);if(w>=0)a.push(v&255);}return a;}
function encode(a){let s='';for(let i=0;i<a.length;i+=3){const v=(a[i]<<16)|((a[i+1]??0)<<8)|(a[i+2]??0);s+=abc[v>>>18&63]+abc[v>>>12&63]+(i+1<a.length?abc[v>>>6&63]:'=')+(i+2<a.length?abc[v&63]:'=');}return s;}
// Bounding ellipsoid is only a diagnostic proxy, not a mesh intersection test.
export function eyeProxies(source){
 const read=decodePortrait(source),mesh=source.meshes.find(m=>m.name==='eyes');if(!mesh)throw Error('shared source eye mesh required');const p=read(mesh.primitives[0].attributes.POSITION);
 return [1,-1].map(sign=>{const q=[];for(let i=0;i<p.length;i+=3)if(p[i]*sign>0)q.push(p.slice(i,i+3));const min=[0,1,2].map(j=>Math.min(...q.map(v=>v[j]))),max=[0,1,2].map(j=>Math.max(...q.map(v=>v[j])));return {center:min.map((x,j)=>(x+max[j])/2),radius:min.map((x,j)=>(max[j]-x)/2)};});
}
export function eyeSensitiveVertices(p,d,eye){
 const out=[];for(let i=0;i<p.length;i+=3){if(Math.hypot(...d.slice(i,i+3))<1e-5)continue;const a=eye.center.map((x,j)=>(p[i+j]-x)/eye.radius[j]),b=eye.radius.map((x,j)=>d[i+j]/x),bb=b.reduce((s,x)=>s+x*x,0),ab=a.reduce((s,x,j)=>s+x*b[j],0),t=bb?Math.max(0,Math.min(1,-ab/bb)):0;if(Math.hypot(...a.map((x,j)=>x+t*b[j]))<1)out.push(i/3);}return out;
}
export function bakeRepairedPortrait(source,eyeSource=source){
 const read=decodePortrait(source),prim=source.meshes[0].primitives[0],p=read(prim.attributes.POSITION),ix=read(prim.indices),neutralN=read(prim.attributes.NORMAL),ids=[];for(let i=0;i<p.length;i+=3)ids.push(p.slice(i,i+3).join(','));
 const {doc:extra,accessor,finish}=heroGltfBuilder(),eyes=eyeProxies(eyeSource),repairs=prim.targets.map((t,i)=>{const d=read(t.POSITION);return repairFaceMorph(p,ix,d,{locked:i<2?eyeSensitiveVertices(p,d,eyes[i]):[]});}),newD=repairs.map(x=>x.delta.map(Math.fround)),cert=certifyFaceMorphs(p,ix,newD);if(!cert.certified)throw Error('repair did not pass continuous projected-area test');
 const targets=newD.map(d=>{const posed=p.map((x,i)=>x+d[i]),n=weldedNormals(posed,ix,ids);return {POSITION:accessor(d,'VEC3',5126,34962,true),NORMAL:accessor(n.map((x,i)=>x-neutralN[i]),'VEC3',5126,34962)};});
 const e=finish(),doc=JSON.parse(JSON.stringify(source)),bytes=decode(doc.buffers[0].uri.split(',')[1]),origLength=bytes.length;while(bytes.length%4)bytes.push(0);const start=bytes.length,vo=doc.bufferViews.length,ao=doc.accessors.length;
 for(const v of e.bufferViews)doc.bufferViews.push({...v,byteOffset:start+(v.byteOffset||0)});for(const a of e.accessors)doc.accessors.push({...a,bufferView:a.bufferView+vo});for(const x of decode(e.buffers[0].uri.split(',')[1]))bytes.push(x);
 doc.buffers[0]={byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)};doc.meshes[0].primitives[0].targets=targets.map(t=>({POSITION:t.POSITION+ao,NORMAL:t.NORMAL+ao}));
 doc.asset.extras={...doc.asset.extras,facialRepair:{version:'M3k',projectedAreaFloor:cert.min,originalBytes:origLength,limitations:'Local projected area, not collision or eyelid occlusion; normal morphs are single-channel endpoint deltas. Original source remains default.'}};
 return {doc,cert,repairs:repairs.map(({before,after})=>({before,after}))};
}
