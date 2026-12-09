// V10.11-ART: low understory and world-space leaf carpet. Offline art candidate.
import {compositionSignals,compositionTerrain,buildComposition,PATCH} from "./m35-woodland-composition.mjs";
const sat=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=sat(x);return x*x*(3-2*x);},tau=2*Math.PI;
function hash(x,z,s){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function understoryMesh(kind,seed=42,lod=0){
 if(!["grass","fern","moss"].includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid understory mesh");
 const r=rng(seed),positions=[],colors=[],indices=[];
 const add=(p,c)=>{positions.push(...p);colors.push(...c.map(sat));return positions.length/3-1;};
 const tri=(a,b,c)=>indices.push(a,b,c);
 const leaf=(a,b,w,c)=>{
  const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1,mid=a.map((v,i)=>(v+b[i])*.5);mid[1]+=.008;
  const A=add(a,c.map(v=>v*.74)),B=add([mid[0]-dz/l*w,mid[1],mid[2]+dx/l*w],c),C=add([mid[0]+dz/l*w,mid[1]-.003,mid[2]-dx/l*w],c.map(v=>v*.82)),D=add(b,c.map(v=>v*1.12));tri(A,B,C);tri(B,D,C);
 };
 if(kind==="grass"){
  for(let i=0;i<(lod?4:8);i++){
   const a=r()*tau,c=Math.cos(a),s=Math.sin(a),h=.10+.12*r(),bend=.045+.07*r(),w=.007+.008*r(),x=(r()-.5)*.075,z=(r()-.5)*.075,g=.75+.45*r(),color=[.105*g,.19*g,.045*g];
   const A=add([x-s*w,0,z+c*w],color.map(v=>v*.62)),B=add([x+s*w,0,z-c*w],color.map(v=>v*.62));
   const C=add([x+c*bend*.37-s*w*.65,h*.58,z+s*bend*.37+c*w*.65],color),D=add([x+c*bend*.37+s*w*.65,h*.58,z+s*bend*.37-c*w*.65],color),E=add([x+c*bend,h*.83,z+s*bend],color.map(v=>v*1.16));
   tri(A,C,B);tri(B,C,D);tri(C,E,D);
  }
 }else if(kind==="fern"){
  const fronds=lod?3:5,pairs=lod?3:6;
  for(let f=0;f<fronds;f++){
   const a=tau*f/fronds+(r()-.5)*.5,c=Math.cos(a),s=Math.sin(a),len=.21+.10*r(),height=.10+.12*r(),g=.80+.4*r(),color=[.068*g,.22*g,.044*g];
   const center=t=>[c*len*t,.025+height*Math.sin(t*Math.PI*.73),s*len*t];
   for(let i=0;i<pairs;i++){
    const t=.15+.72*i/pairs,p=center(t),spread=(.055+.015*r())*Math.sin(Math.PI*t)**.65;
    for(const sign of [-1,1]){const b=[p[0]+c*.034-s*spread*sign,p[1]-.018*sign**2,p[2]+s*.034+c*spread*sign];leaf(p,b,.010*(1-t*.55),color);}
   }
   leaf(center(.75),center(1),.012,color);
  }
 }else{
  const sides=lod?5:8;
  for(let i=0;i<(lod?2:4);i++){
   const x=(r()-.5)*.15,z=(r()-.5)*.15,rad=.035+.045*r(),h=.012+.022*r(),g=.72+.5*r(),color=[.093*g,.165*g,.039*g];
   const top=add([x,h,z],color.map(v=>v*1.13)),ring=[];
   for(let j=0;j<sides;j++){const a=j*tau/sides,k=.77+.23*r();ring.push(add([x+Math.cos(a)*rad*k,.002,z+Math.sin(a)*rad*k],color.map(v=>v*.72)));}
   for(let j=0;j<sides;j++)tri(top,ring[(j+1)%sides],ring[j]);
  }
 }
 let radius=0;for(let i=0;i<positions.length;i+=3)radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));
 return {kind,lod,positions,colors,indices,radius,doubleSided:true};
}
// Multi-scale leaf silhouettes painted into a ground layer (no extra triangles).
// Coverage is continuous and trail-suppressed; not a geometry or alpha-cutout layer.
export function carpetAt(x,z,seed=42,footprint=.01){
 if(![x,z,footprint].every(Number.isFinite)||footprint<=0||!Number.isSafeInteger(seed))throw Error("invalid carpet sample");
 const s=compositionSignals(x,z),cell=.13;
 let mask=0,color=[0,0,0],relief=0;
 const ix=Math.floor(x/cell),iz=Math.floor(z/cell);
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const a=ix+i,b=iz+j,h=hash(a,b,seed+91);
  const cx=(a+.18+.64*hash(a,b,seed+92))*cell,cz=(b+.18+.64*hash(a,b,seed+93))*cell,yaw=tau*hash(a,b,seed+94),c=Math.cos(yaw),sn=Math.sin(yaw);
  const local=compositionSignals(cx,cz),density=(.20+.60*local.shade+.18*local.moisture)*(1-local.trail);if(h>density)continue;
  const u=(x-cx)*c+(z-cz)*sn,v=-(x-cx)*sn+(z-cz)*c,len=.041+.035*hash(a,b,seed+95),width=.016+.015*hash(a,b,seed+96);
  const t=u/len,edge=Math.hypot(t,v/(width*Math.max(.45,1-.35*Math.abs(t)))),aa=Math.min(.65,footprint/(width*2)),m=1-sm((edge-(1-aa))/(2*aa));
  if(m>mask){mask=m;const age=hash(a,b,seed+97),vein=Math.exp(-Math.abs(v)*240)*.17;
   color=[.17+.13*age+vein,.08+.085*age+vein*.55,.027+.035*age+vein*.18];relief=.45*m;}
 }
 const moss=(1-s.trail)*s.moisture*sm((.5+.25*Math.sin(x*11+Math.cos(z*7))+.25*Math.sin(z*13+x*2)-.48)/.35)*.65;
 return {leaf:mask*(1-s.trail),color,relief,moss};
}
export function buildUnderstory(seed=42,triangleBudget=4200,policy="priority"){
 if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(triangleBudget)||triangleBudget<0||triangleBudget>100000||!["priority","balanced"].includes(policy))throw Error("invalid understory budget");
 const base=buildComposition(seed,"spatial","dense"),objects=[],pool=[],limits={grass:100,fern:18,moss:42},counts={grass:0,fern:0,moss:0};let triangles=0;
 const desired={grass:2400,fern:756,moss:420},spent={grass:0,fern:0,moss:0};
 const caps=Object.fromEntries(Object.entries(desired).map(([k,v])=>[k,policy==="balanced"?Math.floor(Math.min(v,triangleBudget*v/3576)):triangleBudget]));
 for(let j=0;j<25;j++)for(let i=0;i<25;i++){
  const x=(i-12)*.18+(hash(i,j,seed+31)-.5)*.09,z=(j-12)*.18+(hash(i,j,seed+32)-.5)*.09,s=compositionSignals(x,z),rank=hash(i,j,seed+33);
  pool.push({id:j*25+i,x,z,signals:s,rank,meshSeed:seed+j*25+i,yaw:tau*hash(i,j,seed+34)});
 }
 const used=new Set();
 for(const kind of ["fern","moss","grass"]){
  const score=p=>.35*p.rank+(kind==="fern"?.45*p.signals.shade+.2*p.signals.moisture:kind==="moss"?.6*p.signals.moisture:.35*(1-p.signals.rock)+.3*(1-p.signals.shade));
  for(const p of pool.slice().sort((a,b)=>score(b)-score(a)||a.id-b.id)){
   if(counts[kind]>=limits[kind])break;if(used.has(p.id))continue;
   const lod=kind==="fern"?1:kind==="moss"?1:0,scale=.72+.38*p.rank,m=understoryMesh(kind,p.meshSeed,lod),radius=m.radius*scale,tris=m.indices.length/3,t=compositionTerrain(p.x,p.z);
   if(t.blocked||t.clearance<radius||triangles+tris>triangleBudget||spent[kind]+tris>caps[kind])continue;
   if(base.objects.some(o=>o.kind==="stone"&&Math.hypot(o.x-p.x,o.z-p.z)<o.radius+radius*.55))continue;
   if(objects.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<(o.radius+radius)*.68))continue;
   objects.push({...p,kind,lod,scale,radius,triangles:tris});used.add(p.id);triangles+=tris;spent[kind]+=tris;counts[kind]++;
  }
 }
 return {seed,policy,base,objects,counts,triangles,totalTriangles:base.triangles+triangles};
}
