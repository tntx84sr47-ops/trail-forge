// V10.17-ART: original deadwood geometry, metres. Offline art prototypes.
export const DEADWOOD_FORMS=["fallen_log","hollow_stump","snag"];
const tau=2*Math.PI,sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function deadwoodMesh(kind,seed=42,lod=0){
 if(!DEADWOOD_FORMS.includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid deadwood");
 const r=rng(seed),positions=[],colors=[],uv=[],indices=[],barkIndices=[],cutIndices=[],innerIndices=[],seams=[],parts=[];
 const add=(p,c,u,v)=>{positions.push(...p);colors.push(...c);uv.push(u,v);return positions.length/3-1;};
 const sides=lod?8:14,rad=(.32+.14*r()),height=kind==="fallen_log"?3.4+1.5*r():kind==="snag"?4.5+2*r():.65+.45*r(),phase=r()*tau;
 const bark=[.16,.105,.055],cut=[.37,.25,.13],inside=[.065,.04,.023];
 // The outer stump shell, rim and inner wall share exact spatial boundaries but distinct UVs.
 const profile=a=>1+.10*Math.sin(3*a+phase)+.05*Math.sin(7*a+phase);
 const jag=a=>.09*Math.sin(5*a+phase)+.045*Math.cos(9*a);
 const ring=(center,radius,t,axis,material,jagged=false)=>{
  const d=unit(axis),right=unit(cross(d,Math.abs(d[1])>.95?[1,0,0]:[0,1,0])),up=cross(right,d),ids=[];
  for(let j=0;j<=sides;j++){const a=tau*(j%sides)/sides,p=center.map((v,k)=>v+radius*profile(a)*(right[k]*Math.cos(a)+up[k]*Math.sin(a))+(jagged?jag(a)*d[k]:0));ids.push(add(p,material,j/sides,t));}
  seams.push([ids[0],ids.at(-1)]);return ids;
 };
 function bridge(a,b,out,reverse=false){for(let j=0;j<sides;j++){const q=[a[j],b[j],a[j+1],a[j+1],b[j],b[j+1]];if(reverse)for(let k=0;k<6;k+=3)[q[k+1],q[k+2]]=[q[k+2],q[k+1]];out.push(...q);}}
 function copyRing(ids,c){const a=ids.map((id,j)=>add(positions.slice(id*3,id*3+3),c,j/sides,1));seams.push([a[0],a.at(-1)]);return a;}
 function cap(ids,c,reverse=false){const a=copyRing(ids,c),p=[0,1,2].map(k=>a.slice(0,-1).reduce((s,id)=>s+positions[id*3+k],0)/sides),id=add(p,c,.5,.5);for(let j=0;j<sides;j++){uv[a[j]*2]=.5+.48*Math.cos(tau*j/sides);uv[a[j]*2+1]=.5+.48*Math.sin(tau*j/sides);cutIndices.push(id,...(reverse?[a[j+1],a[j]]:[a[j],a[j+1]]));}uv[a.at(-1)*2]=uv[a[0]*2];uv[a.at(-1)*2+1]=uv[a[0]*2+1];}
 const axis=kind==="fallen_log"?[1,.04,0]:[0,1,0],center=t=>kind==="fallen_log"?[(t-.5)*height,rad*.98+.04*height*t,.09*Math.sin(Math.PI*t)]:[.14*t*t,-.10+height*t,.10*Math.sin(t*2.4)];
 const rings=lod?5:9,outer=[];
 for(let i=0;i<rings;i++){const t=i/(rings-1),radius=rad*(kind==="hollow_stump"?1.35-.35*t:1-.48*t);outer.push(ring(center(t),radius,t,axis,bark,i===rings-1));}
 for(let i=1;i<rings;i++)bridge(outer[i-1],outer[i],barkIndices);
 cap(outer[0],cut,true);
 if(kind==="hollow_stump"){
  const top=center(1),rim=ring(top,rad*.63,1,axis,cut,true),outerRim=copyRing(outer.at(-1),cut);bridge(outerRim,rim,cutIndices);
  const innerTop=copyRing(rim,inside),bottom=ring([top[0],top[1]-height*.64,top[2]],rad*.42,0,axis,inside);bridge(innerTop,bottom,innerIndices);
  // Dark floor is physical geometry, not a painted black hole.
  const mid=add([top[0],top[1]-height*.64,top[2]],inside,.5,.5);for(let j=0;j<sides;j++)innerIndices.push(mid,bottom[j+1],bottom[j]);
  parts.push({type:"cavity",depth:height*.64,mouthRadius:rad*.63});
 }else{
  cap(outer.at(-1),cut);
  const count=lod?2:4;
  for(let i=0;i<count;i++){
   const t=.24+.58*i/count,p=center(t),a=phase+i*2.4,q=kind==="fallen_log"?[p[0]+.23,p[1]+.27+.25*r(),p[2]+Math.cos(a)*.33]:[p[0]+Math.cos(a)*(.6+.5*r()),p[1]+.65,p[2]+Math.sin(a)*(.6+.5*r())],d=sub(q,p),a0=ring(p,rad*.31,0,d,bark),b0=ring(q,rad*.13,1,d,bark,true);bridge(a0,b0,barkIndices);cap(b0,cut);parts.push({type:"broken_branch",base:p,end:q});
  }
 }
 indices.push(...barkIndices,...cutIndices,...innerIndices);
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(let i=0;i<positions.length;i++){const k=i%3;bounds.min[k]=Math.min(bounds.min[k],positions[i]);bounds.max[k]=Math.max(bounds.max[k],positions[i]);}
 return {kind,lod,positions,colors,uv,indices,barkIndices,cutIndices,innerIndices,seams,parts,bounds,doubleSided:true};
}
