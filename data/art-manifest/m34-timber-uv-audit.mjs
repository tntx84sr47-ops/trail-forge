/** Sample common planar surfaces at identical assembled local positions.
 * Nonoverlapping geometry, bevels and cylindrical peg sides are explicitly excluded.
 */
import {buildPegJoinery} from './m34-timber-peg.mjs';
import {buildJoineryLOD} from './m34-timber-joinery-lod.mjs';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
function triangles(m){
 return m.groups.flatMap(g=>g.triangleParts.map((part,i)=>({part:part==='tenon'?'beam':part,material:g.material,p:[0,1,2].map(k=>g.position.slice(i*9+k*3,i*9+k*3+3)),uv:[0,1,2].map(k=>g.uv.slice(i*6+k*2,i*6+k*2+2)),n:g.normal.slice(i*9,i*9+3)})));
}
function interpolate(t,p){
 const a=sub(t.p[1],t.p[0]),b=sub(t.p[2],t.p[0]),q=sub(p,t.p[0]);if(Math.abs(dot(q,t.n))>1e-8)return null;
 const aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),aq=dot(a,q),bq=dot(b,q),d=aa*bb-ab*ab;
 const u=(bb*aq-ab*bq)/d,v=(aa*bq-ab*aq)/d,w=1-u-v;
 if(Math.min(u,v,w)<-1e-8)return null;
 return t.uv[0].map((x,i)=>w*x+u*t.uv[1][i]+v*t.uv[2][i]);
}
export function auditJoineryUV(){
 const full=triangles(buildPegJoinery()),rows=[];
 for(const detail of ['near','mid']){
  const proxy=triangles(buildJoineryLOD({detail}));let matched=0,unmatched=0,excluded=0,max=0;const byPart={};
  for(const t of proxy){
   if(Math.max(...t.n.map(Math.abs))<.999999||t.part==='peg'&&t.material==='oak_longgrain'){excluded++;continue;}
   const candidates=full.filter(f=>f.part===t.part&&f.material===t.material&&dot(f.n,t.n)>.999999);
   const bucket=byPart[t.part]??={matched:0,unmatched:0,max:0};
   for(let i=1;i<=6;i++)for(let j=1;j<=7-i;j++){
    const u=i/8,v=j/8,w=1-u-v,p=t.p[0].map((x,k)=>w*x+u*t.p[1][k]+v*t.p[2][k]);
    const a=interpolate(t,p);let b=null;
    for(const f of candidates){b=interpolate(f,p);if(b)break;}
    if(!b){unmatched++;bucket.unmatched++;continue;}
    const err=Math.max(...a.map((x,k)=>Math.abs(x-b[k])));
    matched++;bucket.matched++;max=Math.max(max,err);bucket.max=Math.max(bucket.max,err);
   }
  }
  rows.push({detail,matched,unmatched,excludedTriangles:excluded,maxUVError:max,byPart});
 }
 return rows;
}
