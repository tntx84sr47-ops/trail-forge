/** Smooth lofts with shared vertices and stable UVs; no animation/game state.
 * Human rings are horizontal, horse rings perpendicular to the centreline.
 * All coordinates match the existing rigs in metres. */
export type Vec3=[number,number,number];
export type RGB=[number,number,number];
export interface Surface{positions:number[];indices:number[];uv:number[];colors:number[]}
export interface Ring{center:Vec3;radiusA:number;radiusB:number}
const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:Vec3):Vec3=>mul(a,1/(Math.hypot(...a)||1));
const sub=(a:Vec3,b:Vec3):Vec3=>add(a,mul(b,-1));
export function hexRGB(hex:string):RGB{const n=parseInt(hex.replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const cat=(a:number,b:number,c:number,d:number,t:number)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
export function smoothRings(keys:readonly Ring[],steps=3):Ring[]{
 const rings:Ring[]=[];
 for(let i=0;i<keys.length-1;i++){
  const a=keys[Math.max(0,i-1)]!,b=keys[i]!,c=keys[i+1]!,d=keys[Math.min(keys.length-1,i+2)]!;
  for(let j=0;j<steps;j++){const t=j/steps;
   rings.push({center:[0,1,2].map(k=>cat(a.center[k]!,b.center[k]!,c.center[k]!,d.center[k]!,t)) as Vec3,
    radiusA:Math.max(.0008,cat(a.radiusA,b.radiusA,c.radiusA,d.radiusA,t)),radiusB:Math.max(.0008,cat(a.radiusB,b.radiusB,c.radiusB,d.radiusB,t))});
  }
 }
 rings.push(keys[keys.length-1]!);return rings;
}
/** angle 0 = positive A; human A=+X B=+Z, horse A=+Z B derived
 * from centreline. The optional sculpt callback can form muscles, folds or face
 * topology; it must not change the rig pivots. */
export function loft(keys:readonly Ring[],segments:number,steps:number,axis:'human'|'horse',color:RGB,
 sculpt?:(p:Vec3,t:number,theta:number)=>Vec3,tint?:(p:Vec3,t:number,theta:number)=>RGB):Surface{
 const rings=smoothRings(keys,steps),positions:number[]=[],indices:number[]=[],uv:number[]=[],colors:number[]=[];
 const s=Math.max(8,Math.trunc(segments));
 for(let i=0;i<rings.length;i++){
  const r=rings[i]!,t=i/(rings.length-1);
  const tangent=norm(sub(rings[Math.min(i+1,rings.length-1)]!.center,rings[Math.max(0,i-1)]!.center));
  const a:Vec3=axis==='human'?[1,0,0]:[0,0,1];
  const b:Vec3=axis==='human'?[0,0,1]:norm(cross(tangent,a));
  for(let j=0;j<s;j++){
   const theta=j/s*Math.PI*2;
   let p=add(r.center,add(mul(a,r.radiusA*Math.cos(theta)),mul(b,r.radiusB*Math.sin(theta))));
   if(sculpt)p=sculpt(p,t,theta);positions.push(...p);uv.push(j/s,t);
   const c=tint?tint(p,t,theta):color;colors.push(...c);
  }
 }
 // Human ascending Y: A cross B is -Y. Horse: A cross (tangent cross A) is tangent.
 // Winding follows the axis and does not split the angular seam.
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<s;j++){
   const a=i*s+j,b=i*s+(j+1)%s,c=a+s,d=b+s;
   if(axis==='human')indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
 }
 // Small closed end caps; avoid zero-radius rings and degenerate normals.
 for(const end of [0,rings.length-1]){
   const r=rings[end]!,k=positions.length/3;positions.push(...r.center);uv.push(.5,end?1:0);colors.push(...color);
   for(let j=0;j<s;j++){const a=end*s+j,b=end*s+(j+1)%s;
     if((axis==='human')===(end===0))indices.push(k,a,b);else indices.push(k,b,a);
   }
 }
 return {positions,indices,uv,colors};
}
export const ring=(x:number,y:number,z:number,a:number,b:number):Ring=>({center:[x,y,z],radiusA:a,radiusB:b});
export const gauss=(x:number,c:number,w:number)=>Math.exp(-(((x-c)/w)**2));
export function blendRGB(a:RGB,b:RGB,t:number):RGB{return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];}
