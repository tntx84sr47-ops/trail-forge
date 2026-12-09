// V10.5b original procedural micro-materials for the refined UV-ready geometry.
// Linear-light albedo authoring; GL +Y normal; packed AO/roughness/metallic.
// Bark repeats on both axes. Endgrain and leaf use a clamped UV island.
export const DETAIL_MATERIALS=Object.freeze(["bark","endgrain","dry_leaf"]);
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const byte=x=>Math.round(clamp(x)*255);
export function bakeDetailMaterial(kind,size=128,seed=42){
 if(!DETAIL_MATERIALS.includes(kind)||!Number.isInteger(size)||size<32||size>512||(size&(size-1))||!Number.isSafeInteger(seed))throw Error("invalid detail material");
 const wrap=(x,n)=>(x%n+n)%n,sm=x=>x*x*(3-2*x);
 function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul((seed|0)+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
 function noise(u,v,nx,ny,k){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap(x,nx),wrap(y,ny),k);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b);}
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),height=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=y*size+x,j=i*4;
  const n=noise(u,v,7,9,1),f=noise(u,v,Math.min(48,size/2),Math.min(48,size/2),2);
  let h,base,r,ao;
  if(kind==="bark"){
   const warp=.055*(noise(u,v,5,3,11)-.5),p=u+warp;
   const ridge=.5+.5*Math.sin(tau*(p*13+.18*Math.sin(tau*v*2)));
   const crack=(1-ridge)**7,grain=noise(p,v,32,5,12),weather=noise(u,v,5,7,13);
   h=.52*ridge+.32*grain+.16*f-.28*crack;
   const g=.65+.50*weather+.16*grain-.28*crack;
   base=[.25*g,.139*g,.067*g];r=.81+.12*crack+.05*f;ao=1-.26*crack;
  }else if(kind==="endgrain"){
   const a=u-.5,b=v-.5,d=Math.hypot(a,b),angle=Math.atan2(b,a),rings=.5+.5*Math.sin(tau*(d*17+.10*Math.sin(angle*5)+.12*n)),crack=(.5+.5*Math.cos(angle*7+.3*n))**24*clamp((d-.12)*4);
   h=.64*rings+.22*f-.25*crack;const g=.75+.20*rings+.16*n-.25*crack;
   base=[.36*g,.214*g,.104*g];r=.78+.12*crack+.07*f;ao=1-.28*crack;
  }else{
   const d=Math.abs(v-.5),mid=Math.exp(-d*d/.00032),vein=Math.exp(-((Math.sin(tau*(u*7-d*3.2+.08*n)))**2)/.055)*clamp((.5-d)*3),edge=clamp((d-.32)*5),spot=clamp((n-.58)*3);
   h=.44*mid+.29*vein+.12*f+.1*n;const g=.79+.24*n+.18*mid+.08*vein-.21*spot-.14*edge;
   base=[.35*g,.17*g*(1-.25*edge),.047*g];r=.76+.13*edge+.08*f;ao=1-.10*spot;
  }
  height[i]=h;for(let c=0;c<3;c++)albedo[j+c]=byte(srgb(clamp(base[c])));albedo[j+3]=255;orm.set([byte(ao),byte(r),0,255],j);
 }
 // Central differences in UV coordinates. +Y tangent normal uses negative v derivative
 // for GL/glTF texture-space convention: UV +V follows the supplied tangent basis.
 const index=(x,y)=>kind==="bark"?wrap(y,size)*size+wrap(x,size):Math.max(0,Math.min(size-1,y))*size+Math.max(0,Math.min(size-1,x));
 const strength=kind==="bark"?.025:kind==="endgrain"?.012:.009;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(height[index(x+1,y)]-height[index(x-1,y)])*size*.5*strength,dy=(height[index(x,y+1)]-height[index(x,y-1)])*size*.5*strength,len=Math.hypot(dx,dy,1);
  normal.set([byte(.5-.5*dx/len),byte(.5-.5*dy/len),byte(.5+.5/len),255],4*(y*size+x));
 }
 return {kind,size,albedo,normal,orm};
}
