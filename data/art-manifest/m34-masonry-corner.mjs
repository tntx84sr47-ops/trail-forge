/** Isolated near-LOD limestone corner study, metres. Not structural or collision geometry.
 * Alternating through-corner stones, recessed mortar core, metric side UV.
 */
import {SURFACES} from './m34-portable-pbr.mjs';
import {MORTAR} from './m34-lime-mortar.mjs';
export const CORNER=Object.freeze({length:1.2,thickness:.2,course:.2,courses:6,joint:.012,recess:.008,chamfer:.003});
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>a.map(v=>v/Math.hypot(...a));
const random=(row,axis,k,seed)=>{let h=Math.imul(row+19,374761393)^Math.imul(axis==='x'?31:73,668265263)^Math.imul(k+7,1274126177)^Math.imul(seed,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
export function cornerBlocks({irregular=false,seed=42}={}){
 if(typeof irregular!=='boolean'||!Number.isSafeInteger(seed))throw Error('invalid stone layout');
 const d=CORNER,blocks=[],level=i=>i*d.course+(irregular&&i>0&&i<d.courses?(random(i,'x',92,seed)-.5)*.024:0);
 for(let row=0;row<d.courses;row++){
  const primary=row%2===0?'x':'z',add=(axis,nomA,nomB)=>{
   const shift=v=>irregular&&v>.201&&v<d.length-.001?v+(random(row,axis,Math.round(v*100),seed)-.5)*.064:v;
   const a=shift(nomA),b=shift(nomB);
   const nominal=axis==='x'?[a,b,0,d.thickness]:[0,d.thickness,a,b];
   const [x0,x1,z0,z1]=nominal;
   // At the external corner both faces belong to one stone; do not inset the outer edge.
   const g=d.joint/2,edge=irregular?(random(row,axis,Math.round(nomA*100)+200,seed)-.5)*.003:0;
   const bounds=[x0+(x0>0?g:0),x1-(axis==='x'&&x1<d.length?g:0),z0+(z0>0?g:0),z1-(axis==='z'&&z1<d.length?g:0),level(row)+g+edge,level(row+1)-g+edge];
   blocks.push({id:row+'-'+axis+'-'+nomA.toFixed(2),row,axis,nominal,bounds,corner:a===0});
  };
  for(const [a,b] of [[0,.4],[.4,.8],[.8,1.2]])add(primary,a,b);
  for(const [a,b] of [[.2,.6],[.6,1],[1,1.2]])add(primary==='x'?'z':'x',a,b);
 }
 return blocks;
}
export function buildMasonryCorner({detail='near',irregular=false,seed=42}={}){
 if(!['near','mid'].includes(detail))throw Error('invalid detail');
 const d=CORNER,m=SURFACES.limestone.meters,groups=new Map(),faces=[];
 function face(material,id,ps,N,uv){
  if(!groups.has(material))groups.set(material,{material,position:[],normal:[],uv:[]});
  const g=groups.get(material),start=g.position.length/3;
  for(let i=1;i<ps.length-1;i++){
   let ix=[0,i,i+1];if(dot(cross(sub(ps[i],ps[0]),sub(ps[i+1],ps[0])),N)<0)ix=[0,i+1,i];
   for(const j of ix){g.position.push(...ps[j]);g.normal.push(...N);g.uv.push(...uv[j]);}
  }
  faces.push({material,id,points:ps,normal:N,uv,start,count:(ps.length-2)*3});
 }
 function prism(id,bounds,c,material){
  const [x0,x1,z0,z1,y0,y1]=bounds;
  // Start on interior side; unwrap perimeter continuously through external corner.
  const p=c?[[x1,z1-c],[x1-c,z1],[x0+c,z1],[x0,z1-c],[x0,z0+c],[x0+c,z0],[x1-c,z0],[x1,z0+c]]:[[x1,z1],[x0,z1],[x0,z0],[x1,z0]];
  // Parameterize bevels by the original sharp perimeter (two short edges).
  // Shared flat faces retain exactly the same UV between near and mid.
  const phase=Array.from(id).reduce((h,k)=>Math.imul(h^k.charCodeAt(0),16777619),2166136261)>>>0;
  const uPhase=phase/4294967296,vPhase=((phase>>>16)&65535)/65536;
  let distance=c?-c:0;
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.abs(dx)+Math.abs(dz),N=unit([dz,0,-dx]);
   face(material,id,[[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]],N,[[uPhase+distance/m,vPhase+y0/m],[uPhase+(distance+l)/m,vPhase+y0/m],[uPhase+(distance+l)/m,vPhase+y1/m],[uPhase+distance/m,vPhase+y1/m]]);
   distance+=l;
  }
  for(const [y,sign] of [[y0,-1],[y1,1]])face(material,id,p.map(v=>[v[0],y,v[1]]),[0,sign,0],p.map(v=>[uPhase+v[0]/m,vPhase+v[1]/m]));
 }
 const blocks=cornerBlocks({irregular,seed});
 // Core is a single L extrusion: no coincident faces at the return.
 const t=d.thickness-d.recess,l=d.length-(irregular?d.recess:0),p=[[d.recess,d.recess],[l,d.recess],[l,t],[t,t],[t,l],[d.recess,l]],h=d.courses*d.course-d.joint/2-d.recess;
 const mortarMeters=irregular?MORTAR.meters:m;
 let along=0;
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  face('mortar','core',[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],h,b[1]],[a[0],h,a[1]]],unit([dz,0,-dx]),[[along/mortarMeters,0],[(along+len)/mortarMeters,0],[(along+len)/mortarMeters,h/mortarMeters],[along/mortarMeters,h/mortarMeters]]);along+=len;
 }
 for(const [y,s] of [[0,-1],[h,1]])for(const q of [[[d.recess,d.recess],[l,d.recess],[l,t],[d.recess,t]],[[d.recess,t],[t,t],[t,l],[d.recess,l]]])face('mortar','core',q.map(v=>[v[0],y,v[1]]),[0,s,0],q.map(v=>[v[0]/mortarMeters,v[1]/mortarMeters]));
 for(const b of blocks)prism(b.id,b.bounds,detail==='near'?d.chamfer*(irregular?.55+1.5*random(b.row,b.axis,Math.round(b.nominal[b.axis==='x'?0:2]*100)+400,seed):1):0,'limestone');
 return {detail,irregular,seed,blocks,groups:[...groups.values()],faces,triangles:faces.reduce((s,f)=>s+f.count/3,0),notes:'Opaque visual review; mortar intentionally overlaps buried stone volume. Stone geometry is not collision geometry.'};
}
