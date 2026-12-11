import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {marine19MapMesh,marine19Index,marine19Decode} from './marine19-mapping.mjs';
import {marine19Oak} from './marine19-oak.mjs';
import {indexMarineMesh} from './marine16-presentation.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const stats=[];
for(const [name,mesh] of [...['rowboat','ferry'].flatMap(k=>['near','mid'].map(l=>[k+'-'+l,buildMarine(k,l)])),['oar-mid',buildOar('mid')]]){
 const m=marine19MapMesh(mesh),idx=marine19Index(mesh),base=indexMarineMesh(mesh),n=mesh.positions.length/3;
 check(m.positions===mesh.positions&&m.normals===mesh.normals&&m.colors===mesh.colors,'source buffers untouched');check(idx.indices.length===n,'triangle count');
 for(let i=0;i<n;i++){
  const j=idx.indices[i];for(const [a,b,w] of [[mesh.positions,idx.positions,3],[mesh.normals,idx.normals,3],[mesh.colors,idx.colors,3],[m.uv,idx.uv,2],[m.tangents,idx.tangents,4]])for(let k=0;k<w;k++)check(b[j*w+k]===Math.fround(a[i*w+k]),'exact attribute reconstruction');
  const t=m.tangents.slice(i*4,i*4+3),normal=mesh.normals.slice(i*3,i*3+3);check(Math.abs(Math.hypot(...t)-1)<1e-8&&Math.abs(dot(t,normal))<1e-8&&m.tangents[i*4+3]===1,'orthogonal tangent');
 }
 for(let i=0;i<n;i+=3){const [u,v,a,b,c,d]=m.uv.slice(i*2,i*2+6);check(Math.abs((a-u)*(d-v)-(b-v)*(c-u))>1e-10,'nonzero UV area');}
 stats.push({name,triangles:n/3,flatBytes:base.bytes,pbrBytes:idx.bytes,vertices:idx.positions.length/3});
}
const maps={};for(const k of ['albedo','normal','orm']){const b=marine19Decode(marine19Oak[k]);check(b.length===128*128*4,'RGBA map size');for(let i=0;i<b.length;i+=4){check(b[i+3]===255,'opaque');if(k==='orm')check(b[i+2]===0,'wood nonmetal');if(k==='normal')check(b[i+2]>=128,'upper hemisphere');}maps[k]=b;}
const means=[0,0,0];let min=255,max=0;for(let i=0;i<maps.albedo.length;i+=4){for(let j=0;j<3;j++)means[j]+=maps.albedo[i+j]/16384;min=Math.min(min,maps.albedo[i]);max=Math.max(max,maps.albedo[i]);}
check(max-min>10,'actual variation');console.log('MARINE-19 PASS',checks,stats,{textureBytes:3*128*128*4,albedoMean:means,min,max});
