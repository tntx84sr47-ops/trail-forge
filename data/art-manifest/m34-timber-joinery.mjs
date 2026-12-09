/** Isolated near-LOD through-mortise/tenon study in metres.
 * Open mortise, reduced tenon, positive clearance; no structural simulation.
 * Two material batches, no dependency on a live regional house.
 */
import {architectureFaceBasis,projectArchitectureFace} from './m34-architecture-uv.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const JOINERY=Object.freeze({postWidth:.20,postDepth:.20,postHeight:.72,beamLength:.55,beamHeight:.16,beamDepth:.16,tenonHeight:.09,tenonDepth:.07,clearance:.0015,projection:.02,shoulderGap:.001});
export function buildJoinery({exploded=false}={}){
 if(typeof exploded!=='boolean')throw Error('invalid review mode');
 const d=JOINERY,px=d.postWidth/2,py=d.postHeight/2,pz=d.postDepth/2,hy=d.tenonHeight/2+d.clearance,hz=d.tenonDepth/2+d.clearance,ty=d.tenonHeight/2,tz=d.tenonDepth/2,by=d.beamHeight/2,bz=d.beamDepth/2;
 const end=-px-d.shoulderGap,far=end-d.beamLength,tip=px+d.projection,shift=exploded?-.32:0;
 const groups=new Map(),faces=[];
 function quad(part,axis,coord,a,b,c,e,sign,grain,origin){
  const axes=[0,1,2].filter(i=>i!==axis),point=(u,v)=>{const p=[0,0,0];p[axis]=coord;p[axes[0]]=u;p[axes[1]]=v;return p;};
  let p=[point(a,c),point(b,c),point(b,e),point(a,e)],N=[0,0,0];N[axis]=sign;
  if(dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),N)<0)p=[p[0],p[3],p[2],p[1]];
  const basis=architectureFaceBasis('beam',N,{grain,origin}),uv=projectArchitectureFace(p,basis);
  if(!groups.has(basis.material))groups.set(basis.material,{material:basis.material,position:[],normal:[],uv:[]});
  const g=groups.get(basis.material),start=g.position.length/3;
  for(const i of [0,1,2,0,2,3]){g.position.push(...p[i].map((v,k)=>v+(part==='beam'&&k===0?shift:0)));g.normal.push(...N);g.uv.push(...uv[i]);}
  faces.push({part,axis,sign,material:basis.material,start,count:6,area:(b-a)*(e-c)});
 }
 const P=[0,1,0],B=[1,0,0],O=[0,0,0];
 // Post outer X faces are rings with an actual rectangular opening.
 for(const s of [-1,1]){
  const x=s*px;for(const [a,b,c,e] of [[-py,-hy,-pz,pz],[hy,py,-pz,pz],[-hy,hy,-pz,-hz],[-hy,hy,hz,pz]])quad('post',0,x,a,b,c,e,s,P,O);
  quad('post',1,s*py,-px,px,-pz,pz,s,P,[0,s*py,0]);
  quad('post',2,s*pz,-px,px,-py,py,s,P,O);
  // Opening walls face into the cavity.
  quad('post',1,s*hy,-px,px,-hz,hz,-s,P,[0,s*hy,0]);
  quad('post',2,s*hz,-px,px,-hy,hy,-s,P,O);
 }
 // Beam body without a cap over the tenon, with a true shoulder ring.
 quad('beam',0,far,-by,by,-bz,bz,-1,B,[far,0,0]);
 for(const s of [-1,1]){
  quad('beam',1,s*by,far,end,-bz,bz,s,B,O);quad('beam',2,s*bz,far,end,-by,by,s,B,O);
  quad('beam',1,s*ty,end,tip,-tz,tz,s,B,O);quad('beam',2,s*tz,end,tip,-ty,ty,s,B,O);
 }
 for(const [a,b,c,e] of [[-by,-ty,-bz,bz],[ty,by,-bz,bz],[-ty,ty,-bz,-tz],[-ty,ty,tz,bz]])quad('beam',0,end,a,b,c,e,1,B,[end,0,0]);
 quad('beam',0,tip,-ty,ty,-tz,tz,1,B,[tip,0,0]);
 return {mode:exploded?'exploded':'assembled',dimensions:{...d},groups:[...groups.values()],faces,triangles:faces.length*2,vertices:faces.length*6,clearancePerSide:d.clearance};
}
