/** Deterministic textile pilot. One 64 mm physical tile, no photos.
 * Warp/weft interlacing for shirt linen; offset diagonal twill for trousers.
 * Signals are periodic at integer UV boundaries. */
const tau=2*Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const byte=x=>Math.round(clamp(x)*255);
export const fabricTileMetres=.064;
export function fabricSample(kind,u,v){
 const n=kind==='twill'?32:24;
 const slub=.55*Math.sin(tau*(3*u+5*v))+.30*Math.cos(tau*(7*u-2*v))+.15*Math.sin(tau*(11*u+13*v));
 const a=tau*(u*n+.055*Math.sin(tau*v*4)),b=tau*(v*n+.045*Math.sin(tau*u*3));
 const warp=(.5+.5*Math.cos(a))**1.7,weft=(.5+.5*Math.cos(b))**1.7;
 const over=kind==='twill'?.5+.5*Math.cos(tau*(u*n/4-v*n/4)):.5+.5*Math.cos(a*.5)*Math.cos(b*.5);
 const yarn=warp*(.30+.70*over)+weft*(1-.70*over);
 const fine=Math.sin(tau*(53*u+43*v))*.45+Math.cos(tau*(47*u-37*v))*.55;
 const h=.16*yarn+.025*slub+.008*fine;
 const tone=.93+.026*(yarn-.65)+.014*slub+.005*fine;
 const rough=(kind==='twill'?.77:.84)+.035*(yarn-.65)+.025*slub;
 return {h,tone:clamp(tone),rough:clamp(rough,.68,.93)};
}
export function fabricMaps(kind,size=256){
 if(!['linen','twill'].includes(kind)||![128,256].includes(size))throw Error('Invalid textile profile');
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),roughness=new Uint8Array(albedo.length),d=1/size;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)*d,v=(y+.5)*d,s=fabricSample(kind,u,v),i=(y*size+x)*4;
  const dx=(fabricSample(kind,u+d,v).h-fabricSample(kind,u-d,v).h)*1.4,dy=(fabricSample(kind,u,v+d).h-fabricSample(kind,u,v-d).h)*1.4,l=Math.hypot(dx,dy,1);
  const c=byte(s.tone),r=byte(s.rough);albedo.set([c,c,c,255],i);roughness.set([r,r,r,255],i);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],i);
 }
 return {size,albedo,normal,roughness};
}
export function fabricRepeat(circumference,length){return [Math.max(1,Math.round(circumference/fabricTileMetres)),Math.max(1,Math.round(length/fabricTileMetres))];}
