/** Visual interior for the pinned lighthouse hip roof. Not a structural design.
 * Continuous folded deck shell; clipped common rafters; simplified hip/ridge timbers.
 * Vertical offsets keep the exterior roof footprint unchanged.
 */
import {hipFaceLayout,clipHalf,polygonArea} from './m34-hip-roof.mjs';
import {SURFACES} from './m34-portable-pbr.mjs';
import {ARCH_TILES} from './m34-architecture-tiles.mjs';
export const INTERIOR=Object.freeze({deckTop:.002,deckBottom:.046,rafterWidth:.075,rafterDepth:.14,spacing:.48,hipWidth:.13,hipDepth:.18,hipInset:.12,hipTop:.10,edgeMargin:.075,plateWidth:.12,plateDepth:.12,wallOverhang:.64,bearingLength:.10});
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
const key=p=>p.map(v=>Math.round(v*1e8)).join(','),edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
export function buildHipInterior({detail='near',joinery=false}={}){
 if(!['near','mid'].includes(detail)||typeof joinery!=='boolean')throw Error('invalid interior detail');
 const d=INTERIOR,faces=hipFaceLayout(),groups=new Map(),edges=new Map(),parts={deck:0,rafter:0,hip:0,ridge:0,plate:0,bearing:0},members=[];
 function face(part,id,mat,p,uv,N){
  const g=groups.get(mat)??{material:mat,position:[],normal:[],uv:[],triangleTiles:[],triangleFaces:[]};groups.set(mat,g);
  const sign=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),N)>0;
  for(let i=1;i<p.length-1;i++){for(const j of sign?[0,i,i+1]:[0,i+1,i]){g.position.push(...p[j]);g.normal.push(...N);g.uv.push(...uv[j]);}g.triangleTiles.push(id);g.triangleFaces.push(part);parts[part]++;}
 }
 const eaveY=Math.min(...faces.flatMap(f=>f.vertices.map(p=>p[1]))),rx=Math.max(...faces.flatMap(f=>f.vertices.map(p=>Math.abs(p[0]))))-d.wallOverhang,rz=Math.max(...faces.flatMap(f=>f.vertices.map(p=>Math.abs(p[2]))))-d.wallOverhang;
 const world=(f,p,h)=>f.basis.origin.map((v,k)=>v+f.basis.U[k]*p[0]+f.basis.V[k]*p[1]-(k===1?h:0));
 const vertical=(p,h)=>[p[0],p[1]-h,p[2]];
 function timber(part,id,p,grain,depth,floor=null){
  // p is a planar CCW upward-facing polygon; extrude vertically.
  const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),q=p.map(v=>floor===null?vertical(v,depth):[v[0],floor,v[2]]),a=p[0];
  function emit(ps,N,end=false){
   const mat=end?'oak_endgrain':'oak_longgrain',m=SURFACES[mat].meters;
   let V=end?unit(sub(ps[ps.length-1],ps[0])):grain.map((x,k)=>x-N[k]*dot(grain,N));
   if(Math.hypot(...V)<1e-8)V=sub(ps[ps.length-1],ps[0]);V=unit(V);const U=unit(cross(V,N));
   const center=end?ps.reduce((s,v)=>s.map((x,k)=>x+v[k]/ps.length),[0,0,0]):a;
   const uv=ps.map(v=>[dot(sub(v,center),U)/m+(end?.43:0),dot(sub(v,center),V)/m+(end?.56:0)]);
   face(part,id,mat,ps,uv,N);
  }
  emit(p,n);emit(q,floor===null?n.map(v=>-v):[0,-1,0]);
  for(let i=0;i<p.length;i++){const j=(i+1)%p.length,ps=[p[i],q[i],q[j],p[j]],N=unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));emit(ps,N,Math.abs(dot(N,grain))>.75);}
 }
 for(const f of faces){
  const {poly,basis,index}=f,{N,U,V}=basis,m=ARCH_TILES.oak_boards.meters;
  // Grain along eaves, boards across slope. Opposite tangent handedness below.
  const top=poly.map(p=>world(f,p,d.deckTop)),bottom=poly.map(p=>world(f,p,d.deckBottom));
  face('deck',index+':deckTop','oak_boards',top,poly.map(p=>[-p[1]/m,p[0]/m]),N);
  face('deck',index+':deckBottom','oak_boards',bottom,poly.map(p=>[p[1]/m,p[0]/m]),N.map(v=>-v));
  for(let i=0;i<f.vertices.length;i++){
   const a=f.vertices[i],b=f.vertices[(i+1)%f.vertices.length],id=edgeKey(a,b),old=edges.get(id)??[];old.push({a,b,index});edges.set(id,old);
  }
  const uMin=Math.min(...poly.map(p=>p[0])),uMax=Math.max(...poly.map(p=>p[0])),vMin=Math.min(...poly.map(p=>p[1])),vMax=Math.max(...poly.map(p=>p[1])),step=d.spacing*(detail==='mid'?2:1);
  for(let col=Math.ceil(uMin/step);col*step<=uMax;col++){
   const u=col*step;let cut=[[u-d.rafterWidth/2,vMin],[u+d.rafterWidth/2,vMin],[u+d.rafterWidth/2,vMax],[u-d.rafterWidth/2,vMax]];
   const eave=Math.min(...f.vertices.map(p=>p[1]));
   for(let i=0;i<poly.length&&cut.length;i++){
    const j=(i+1)%poly.length,a=poly[i],b=poly[j],isEave=f.vertices[i][1]<=eave+1e-9&&f.vertices[j][1]<=eave+1e-9;
    // Horizontal signed distance to an internal edge equals slope-space
    // signed area times N.y divided by the horizontal edge length.
    const e=sub(f.vertices[j],f.vertices[i]),margin=joinery?d.hipWidth/2*Math.hypot(e[0],e[2])/N[1]:d.edgeMargin*Math.hypot(...sub(b,a));
    cut=clipHalf(cut,a,b,isEave?0:margin);
   }
   if(!cut.length||polygonArea(cut)<.0075)continue;
   const id=index+':rafter:'+Math.round(u/d.spacing);timber('rafter',id,cut.map(p=>world(f,p,d.deckBottom)),V,d.rafterDepth);members.push({id,part:'rafter',index,polygon:cut});
   // Individual tapered bearing shoe at the assumed wall plate centerline.
   // Trim to the rafter footprint; its upper face exactly meets rafter underside.
   const eaveV=Math.max(...poly.map(p=>p[1])),wallV=eaveV-d.wallOverhang/Math.hypot(V[0],V[2]),half=d.bearingLength/(2*Math.hypot(V[0],V[2]));
   let shoe=clipHalf(cut,[u-1,wallV-half],[u+1,wallV-half]);if(shoe.length)shoe=clipHalf(shoe,[u+1,wallV+half],[u-1,wallV+half]);
   if(shoe.length&&polygonArea(shoe)>.002){const pts=shoe.map(p=>world(f,p,d.deckBottom+d.rafterDepth));
    if(pts.every(p=>p[1]>eaveY+.005&&Math.abs(p[0])<=rx+d.plateWidth/2+1e-9&&Math.abs(p[2])<=rz+d.plateWidth/2+1e-9)){
     timber('bearing',id+':bearing',pts,V,0,eaveY);members.push({id:id+':bearing',part:'bearing',index,polygon:shoe,top:pts});
    }
   }
  }
 }
 // Build the adjacency of the three rays meeting at each ridge endpoint.
 const rays=new Map();
 for(const [id,e] of edges)if(e.length===2){const {a,b}=e[0];for(const [p,q] of [[a,b],[b,a]]){const k=key(p),v=unit([q[0]-p[0],0,q[2]-p[2]]),list=rays.get(k)??[];list.push({id,v});rays.set(k,list);}}
 for(const [id,e] of edges){
  const {a,b}=e[0];
  if(e.length===1){
   const p=[vertical(a,d.deckTop),vertical(a,d.deckBottom),vertical(b,d.deckBottom),vertical(b,d.deckTop)],N=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),m=SURFACES.oak_longgrain.meters,L=Math.hypot(...sub(a,b))/m,H=(d.deckBottom-d.deckTop)/m;
   face('deck','eave:'+id,'oak_longgrain',p,[[0,0],[H,0],[H,L],[0,L]],N);continue;
  }
  if(e.length!==2)throw Error('nonmanifold fixture');
  const part=Math.abs(a[1]-b[1])<1e-9?'ridge':'hip',v=sub(b,a),L=Math.hypot(...v),G=unit(v),H=unit([v[2],0,-v[0]]),start=a.map((x,k)=>x+G[k]*d.hipInset),end=b.map((x,k)=>x-G[k]*d.hipInset);
  let p=[start.map((x,k)=>x-H[k]*d.hipWidth/2),end.map((x,k)=>x-H[k]*d.hipWidth/2),end.map((x,k)=>x+H[k]*d.hipWidth/2),start.map((x,k)=>x+H[k]*d.hipWidth/2)].map(p=>vertical(p,d.hipTop));
  if(joinery){
   const X=unit([v[0],0,v[2]]),length=Math.hypot(v[0],v[2]),half=d.hipWidth/2,atA=rays.get(key(a)),atB=rays.get(key(b));
   // Use the equal-width angle bisectors to partition the joint footprint.
   // Leave the original eave-end setback; only the ridge endpoints are mitered.
   const lo=atA.length>1?-d.hipWidth:d.hipInset*length/L,hi=atB.length>1?length+d.hipWidth:length-d.hipInset*length/L;
   let q=[[lo,-half],[hi,-half],[hi,half],[lo,half]];
   for(const [endpoint,neighbors,own] of [[0,atA,X],[length,atB,X.map(x=>-x)]])for(const other of neighbors)if(other.id!==id){
    const n=own.map((x,k)=>x-other.v[k]),A=dot(n,X),B=dot(n,H),O=[endpoint,0];
    q=clipHalf(q,[O[0]-B,O[1]+A],[O[0]+B,O[1]-A]);
   }
   if(!q.length)throw Error('empty mitered beam');
   p=q.map(([s,t])=>[a[0]+X[0]*s+H[0]*t,a[1]+v[1]*s/length-d.hipTop,a[2]+X[2]*s+H[2]*t]);
  }
  if(cross(sub(p[1],p[0]),sub(p[2],p[0]))[1]<0)p.reverse();
  timber(part,part+':'+id,p,G,d.hipDepth);members.push({id:part+':'+id,part,edge:e.map(v=>v.index),top:p});
 }
 // Four miter-free wall plates; butt ends meet at the inside faces.
 for(const sign of [-1,1]){
  const x=sign*rx,z=sign*rz,w=d.plateWidth/2;
  for(const [id,x0,x1,z0,z1,G] of [['x'+sign,x-w,x+w,-rz-w,rz+w,[0,0,1]],['z'+sign,-rx+w,rx-w,z-w,z+w,[1,0,0]]]){
   const p=[[x0,eaveY,z0],[x0,eaveY,z1],[x1,eaveY,z1],[x1,eaveY,z0]];timber('plate','plate:'+id,p,G,d.plateDepth);members.push({id:'plate:'+id,part:'plate',top:p});
  }
 }
 return {detail,joinery,faces,members,groups:[...groups.values()],parts,triangles:Object.values(parts).reduce((s,v)=>s+v,0),notes:'Closed deck shell, simplified timbers. Hip/ridge members offset below deck; tapered common-rafter bearing shoes on assumed wall plate; hip joinery and wall contact not validated. Not structural or collision geometry.'};
}
