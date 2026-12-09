import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {marineOarPose} from './marine16-oar.mjs';
import {marine24Hardware} from './marine24-hardware.mjs';
import {marine25Bearing} from './marine25-bearing.mjs';
import {marine25Prepare,marine25Envelope,marine25Zones} from './marine25-envelope.mjs';
import {marine25Review} from './marine25-review.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)};
function clip(poly,limit,sign){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(-a[1]-limit)*sign,db=(-b[1]-limit)*sign;if(da>=-1e-12)out.push(a);if((da>=-1e-12)!==(db>=-1e-12)){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}return out;}
const oar=buildOar('mid'),bearing=marine25Bearing(oar);
check(bearing.sockets===oar.sockets&&bearing.positions.slice(0,oar.positions.length).every((v,i)=>v===oar.positions[i]),'same original oar');
check(bearing.bearing.count===84,'bounded collar triangles');check(bearing.bearing.inner*Math.cos(Math.PI/12)>.029,'polygon bore clearance');
for(const m of [oar,bearing])for(let i=0;i<m.positions.length;i+=9){const tri=[0,3,6].map(k=>m.positions.slice(i+k,i+k+3));for(const [lo,hi,rad] of marine25Zones){const r=m===oar&&lo===-.025?.029:rad;for(const v of clip(clip(tri,lo,1),hi,-1))check(Math.hypot(v[0],v[2])<=r+1e-9,'envelope contains clipped triangle');}}
const stats=[];
for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const m=marine25Prepare(marine24Hardware(buildMarine(kind,lod)));let good=0,oldGood=0,frames=0,oldTags={},tags={};
 for(const side of [-1,1])for(const effort of [0,.5,1])for(let i=0;i<=60;i++){
  const pose=marineOarPose({kind,side,effort,phase:i/60}),a=marine25Envelope(m,pose),b=marine25Envelope(m,pose,{bearing:false});frames++;good+=Number(a.ok);oldGood+=Number(b.ok);
  check(!a.ok||b.ok,'larger envelope cannot admit rejected shaft');check(a.ok===(a.tags.length===0)&&b.ok===(b.tags.length===0),'diagnostic consistency');
  for(const t of a.tags)tags[t]=(tags[t]??0)+1;for(const t of b.tags)oldTags[t]=(oldTags[t]??0)+1;
 }
 check(oldGood===(kind==='rowboat'?348:217)&&good<frames,'known full hull rejection retained');stats.push({kind,lod,frames,oldGood,good,oldTags,tags});
}
for(const kind of ['rowboat','ferry']){const meshes=['near','mid'].map(l=>marine24Hardware(buildMarine(kind,l)));const r=marine25Review(meshes,{kind,samples:61,bearing:true});check(!r.ok&&r.first!==null&&r.accepted<r.total,'unsafe complete stroke blocked');}
console.log('MARINE-25 PASS',checks,stats);
