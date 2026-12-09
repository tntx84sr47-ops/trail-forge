import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {marine19Decode} from './marine19-mapping.mjs';
import {marine20Surface,marine20Index,marine20WetShader} from './marine20-surface.mjs';
import {marine20Iron} from './marine20-iron.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)};
const stats=[];
for(const [name,m] of [...['rowboat','ferry'].flatMap(k=>['near','mid'].map(l=>[k+'-'+l,buildMarine(k,l)])),['oar-mid',buildOar('mid')]]){
 const q=marine20Surface(m),a=marine20Index(m);check(q.positions===m.positions&&q.normals===m.normals,'original geometry');check(a.indices.length===m.positions.length/3,'triangle count');
 let total=0;for(const g of a.groups){check(g.start===total&&g.count%3===0,'contiguous groups');total+=g.count;}
 check(total===a.indices.length,'full coverage');
 const order=[0,1].flatMap(mat=>q.material.flatMap((v,i)=>v===mat?[i]:[]));
 for(let j=0;j<order.length;j++){const i=order[j],metal=q.material[i];for(let k=0;k<3;k++){
 const v=i*3+k,ix=a.indices[j*3+k];for(const [key,w] of [['positions',3],['normals',3],['colors',3],['uv',2],['tangents',4],['wet',1]])for(let l=0;l<w;l++)check(a[key][ix*w+l]===Math.fround(q[key][v*w+l]),'attribute roundtrip');
 const wet=q.wet[v];check(wet>=0&&wet<=1,'mask bounded');if(metal)check(wet===0&&q.colors.slice(v*3,v*3+3).every(x=>x===1),'metal neutral and dry');
 if(q.positions[v*3+1]>=.14)check(wet===0,'above water band dry');
 }}
 stats.push({name,triangles:total/3,metal:q.material.filter(x=>x===1).length,groups:a.groups.length,bytes:a.bytes});
}
let metallic=0,metalSum=0;for(const key of ['albedo','normal','orm']){const a=marine19Decode(marine20Iron[key]);check(a.length===64*64*4,'map size');for(let i=0;i<a.length;i+=4){check(a[i+3]===255,'opaque');if(key==='orm'){metallic+=a[i+2]>=128?1:0;metalSum+=a[i+2];}}}
check(metallic===4059&&metalSum===1024098,'pinned iron oxidation distribution');
const v='#include <common>\n#include <begin_vertex>',f='#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>',s=marine20WetShader(v,f);
check(s.vertex.includes('vMarineWet = marineWet')&&s.fragment.includes('roughnessFactor - 0.24'),'patch contract');
for(const [a,b] of [['',f],[v,''],[v+'\n#include <common>',f]]){let bad=false;try{marine20WetShader(a,b)}catch{bad=true}check(bad,'changed chunks rejected');}
console.log('MARINE-20 PASS',checks,stats,{bytes:stats.reduce((n,x)=>n+x.bytes,0),maxFleetGroups:stats.reduce((n,x)=>n+x.groups,0),metallic,metalSum});
