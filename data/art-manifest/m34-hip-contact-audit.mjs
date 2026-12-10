/** Quantitative contact audit of the visual hip timber assembly.
 * Sample every internal cut edge of each common rafter. Distinguish horizontal
 * separation from limited beam length and vertical contact. Not a strength test.
 */
import {INTERIOR,buildHipInterior} from './m34-hip-interior.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),key=p=>p.map(v=>Math.round(v*1e8)).join(','),ek=(a,b)=>[key(a),key(b)].sort().join('|');
const inside=(p,poly)=>{const signs=poly.map((q,i)=>{const r=poly[(i+1)%poly.length];return (r[0]-q[0])*(p[2]-q[2])-(r[2]-q[2])*(p[0]-q[0]);});return signs.every(v=>v>=-1e-8)||signs.every(v=>v<=1e-8);};
export function auditHipContacts({detail='near',joinery=false}={}){
 const m=buildHipInterior({detail,joinery}),d=INTERIOR,rows=[];
 const beams=new Map(m.members.filter(v=>['hip','ridge'].includes(v.part)).map(v=>[v.id.slice(v.part.length+1),v]));
 for(const t of m.members.filter(v=>v.part==='rafter')){
  const f=m.faces[t.index],{origin,U,V,N}=f.basis,eave=Math.min(...f.vertices.map(p=>p[1]));
  const world=p=>origin.map((v,k)=>v+U[k]*p[0]+V[k]*p[1]-(k===1?d.deckBottom:0));
  for(let i=0;i<f.poly.length;i++){
   const j=(i+1)%f.poly.length,A=f.vertices[i],B=f.vertices[j];if(A[1]<=eave+1e-9&&B[1]<=eave+1e-9)continue;
   const e=sub(B,A),len=Math.hypot(e[0],e[2]),ux=e[0]/len,uz=e[2]/len,gap=p=>Math.abs((p[0]-A[0])*uz-(p[2]-A[2])*ux)-d.hipWidth/2;
   const beam=beams.get(ek(A,B));if(!beam)throw Error('missing beam');
   const s=p=>(p[0]-A[0])*ux+(p[2]-A[2])*uz,min=Math.min(...beam.top.map(s)),max=Math.max(...beam.top.map(s)),roofY=v=>A[1]+e[1]*v/len;
   const target=joinery?0:d.edgeMargin*N[1]*Math.hypot(...e)/len-d.hipWidth/2;
   for(let k=0;k<t.polygon.length;k++){
    const p=world(t.polygon[k]),q=world(t.polygon[(k+1)%t.polygon.length]);
    if(Math.abs(gap(p)-target)>1e-7||Math.abs(gap(q)-target)>1e-7)continue;
    let contacts=0,outside=0,verticalMiss=0,maxGap=0,minOverlap=Infinity,area=0;
    const edgeLen=Math.hypot(q[0]-p[0],q[2]-p[2]);
    for(let a=0;a<32;a++){
     const z=p.map((v,j)=>v+(q[j]-v)*(a+.5)/32),v=s(z),g=gap(z),top=roofY(v)-d.hipTop;
     maxGap=Math.max(maxGap,Math.abs(g));
     if(v<min-1e-9||v>max+1e-9||(joinery&&!inside(z,beam.top))){outside++;continue;}
     const overlap=Math.min(z[1],top)-Math.max(z[1]-d.rafterDepth,top-d.hipDepth);
     minOverlap=Math.min(minOverlap,overlap);
     if(overlap<=0){verticalMiss++;continue;}
     if(Math.abs(g)<1e-7){contacts++;area+=edgeLen/32*overlap;}
    }
    rows.push({rafter:t.id,beam:beam.id,maxGap,contacts,outside,verticalMiss,minOverlap:Number.isFinite(minOverlap)?minOverlap:null,area});
   }
  }
 }
 return {detail,joinery,rows,edges:rows.length,samples:rows.length*32,contacts:rows.reduce((s,v)=>s+v.contacts,0),outside:rows.reduce((s,v)=>s+v.outside,0),verticalMiss:rows.reduce((s,v)=>s+v.verticalMiss,0),maxGap:Math.max(...rows.map(v=>v.maxGap)),area:rows.reduce((s,v)=>s+v.area,0)};
}
