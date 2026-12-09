/** Isolated slate roof patch in metres, not a roofing engineering design.
 * U across slope, V downhill, normal offset outward. Near closed tiles;
 * edge retains side faces, mid retains top/butt faces only; open proxies for above-roof views.
 */
import {SURFACES} from './m34-portable-pbr.mjs';
export const ROOF_PATCH=Object.freeze({width:1.2,length:1.2,exposure:.20,tileWidth:.20,tileLength:.32,gap:.004,thickness:.008,lift:.05,baseOffset:.002});
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
const hash=s=>Array.from(s).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0;
export function slateTiles({irregular=false,seed=42}={}){
 if(typeof irregular!=='boolean'||!Number.isSafeInteger(seed))throw Error('invalid slate layout');
 const d=ROOF_PATCH,tiles=[],rnd=(row,col,tag)=>hash(seed+':'+row+':'+col+':'+tag)/4294967296;
 for(let row=0;row<Math.round(d.length/d.exposure);row++){
  const v0=row*d.exposure,v1=Math.min(d.length,v0+d.tileLength),offset=row%2*d.tileWidth/2;
  for(let col=-1;col<Math.ceil(d.width/d.tileWidth);col++){
   const boundary=k=>{const x=k*d.tileWidth+offset;return x+(x>1e-8&&x<d.width-1e-8?(rnd(row,k,'joint')-.5)*.012:0);};
   const left=irregular?boundary(col):col*d.tileWidth+offset,right=irregular?boundary(col+1):left+d.tileWidth;
   const u0=Math.max(0,left+d.gap/2),u1=Math.min(d.width,right-d.gap/2);
   if(u1-u0<1e-8)continue;
   const t={id:row+':'+col,row,col,u0,u1,v0,v1,phase:hash(row+':'+col)/4294967296};
   if(irregular){
    const vary=side=>v1===d.length?v1:Math.min(d.length,v1+(rnd(row,col,side)-.5)*.016);
    t.vLeft=vary('left');t.vRight=vary('right');
   }
   tiles.push(t);
  }
 }
 return tiles;
}
export function buildSlateRoof({detail='near',pitch=.42,irregular=false,seed=42}={}){
 if(!['near','edge','mid'].includes(detail)||!Number.isFinite(pitch)||pitch<.1||pitch>1.2)throw Error('invalid slate patch');
 const d=ROOF_PATCH,m=SURFACES.slate.meters,tiles=slateTiles({irregular,seed}),group={material:'slate',position:[],normal:[],uv:[],triangleTiles:[],triangleFaces:[]};
 // Right-handed surface basis: U x V = N.
 const U=[1,0,0],V=[0,-Math.sin(pitch),-Math.cos(pitch)],N=unit(cross(U,V));
 const world=(u,v,h)=>U.map((x,k)=>x*u+V[k]*v+N[k]*h);
 function quad(id,role,p,normal,uv){
  let ix=[0,1,2,0,2,3];if(dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),normal)<0)ix=[0,2,1,0,3,2];
  for(const i of ix){group.position.push(...p[i]);group.normal.push(...normal);group.uv.push(...uv[i]);}
  group.triangleTiles.push(id,id);group.triangleFaces.push(role,role);
 }
 const base=[world(0,0,0),world(d.width,0,0),world(d.width,d.length,0),world(0,d.length,0)];
 quad('deck','deck',base,N,[[0,0],[d.width/m,0],[d.width/m,d.length/m],[0,d.length/m]]);
 for(const t of tiles){
  const {u0,u1,v0,v1,phase,id}=t,h=v=>d.baseOffset+d.lift*(v-v0),vl=t.vLeft??v1,vr=t.vRight??v1;
  const A=[world(u0,v0,h(v0)),world(u1,v0,h(v0)),world(u1,vr,h(vr)),world(u0,vl,h(vl))],B=A.map(p=>p.map((v,k)=>v+N[k]*d.thickness));
  const n=unit(N.map((x,k)=>x-V[k]*d.lift));
  const uv=[[phase,phase],[phase+(u1-u0)/m,phase],[phase+(u1-u0)/m,phase+(vr-v0)*Math.hypot(1,d.lift)/m],[phase,phase+(vl-v0)*Math.hypot(1,d.lift)/m]];
  quad(id,'top',B,n,uv);
  // Exposed downhill edge, with thickness mapped in metres.
  function edge(i,j,role,normal){
   const len=Math.hypot(...sub(A[j],A[i]))/m;
   quad(id,role,[A[i],A[j],B[j],B[i]],normal,[[phase,phase],[phase+len,phase],[phase+len,phase+d.thickness/m],[phase,phase+d.thickness/m]]);
  }
  const butt=irregular?unit(V.map((x,k)=>x*(u1-u0)-U[k]*(vr-vl))):V;
  edge(2,3,'butt',butt);
  if(detail==='near')edge(0,1,'head',V.map(x=>-x));
  if(detail!=='mid'){edge(1,2,'side',U);edge(3,0,'side',U.map(x=>-x));}
  if(detail==='near')quad(id,'bottom',A,n.map(x=>-x),uv);
 }
 return {detail,pitch,irregular,seed,tiles,groups:[group],triangles:group.position.length/9,overlap:d.tileLength-d.exposure,clearance:d.exposure*d.lift-d.thickness,notes:'Edge retains sides, omits head/bottom; mid omits sides too. Deck fills gaps. Single patch, no ridge/hip cuts, no physics or waterproofing validation.'};
}
