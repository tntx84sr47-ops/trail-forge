/** Offline lime mortar PBR material for masonry review. Repeat 0.4 m.
 * Condition modulates a restrained tint only; no change to limestone or existing wear curve.
 */
export const MORTAR=Object.freeze({meters:.4,base:[112,106,92],roughness:.93});
const clamp=x=>Math.max(0,Math.min(1,x)),wrap=(x,n)=>((x%n)+n)%n,fade=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,byte=x=>Math.round(clamp(x)*255);
const hash=(x,y,s)=>{let h=Math.imul(x+19,374761393)^Math.imul(y+71,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
function noise(u,v,n,s){const x=u*n,y=v*n,a=Math.floor(x),b=Math.floor(y),p=fade(x-a),q=fade(y-b),h=(x,y)=>hash(wrap(x,n),wrap(y,n),s);return mix(mix(h(a,b),h(a+1,b),p),mix(h(a,b+1),h(a+1,b+1),p),q);}
export function bakeMortar(size=256,seed=42,condition=1){
 if(![64,128,256,512].includes(size)||!Number.isSafeInteger(seed)||!Number.isFinite(condition)||condition<0||condition>1)throw Error('invalid mortar request');
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),h=new Float32Array(size*size),band=n=>fade(clamp((size/(2*n)-1)/2));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=y*size+x,j=i*4,coarse=noise(u,v,12,seed)-.5,fine=(noise(u,v,48,seed+1)-.5)*band(48),sand=(noise(u,v,96,seed+2)-.5)*band(96);
  const pore=fade(clamp((noise(u,v,32,seed+3)-.72)/.25))*band(32),tint=(1-condition)*.025*(noise(u,v,5,seed+4)-.5);
  h[i]=.00065*coarse+.00055*fine+.00024*sand-.00048*pore;
  for(let k=0;k<3;k++)albedo[j+k]=byte(MORTAR.base[k]/255*(1+.18*coarse+.11*fine+.08*sand-.11*pore+tint));
  albedo[j+3]=255;orm.set([byte(1-.13*pore),byte(MORTAR.roughness+.035*fine),0,255],j);
 }
 const at=(x,y)=>h[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(at(x+1,y)-at(x-1,y))*size/(2*MORTAR.meters),dy=(at(x,y+1)-at(x,y-1))*size/(2*MORTAR.meters),l=Math.hypot(dx,dy,1);
  normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4);
 }
 return {size,meters:MORTAR.meters,albedo,normal,orm};
}
