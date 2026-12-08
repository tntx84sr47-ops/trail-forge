/** ART-09b material inputs. Deterministic, tileable, neutral microdetail;
 * not photographs, scanned assets or a substitute for authored character maps.
 * Two packed RGBA data sets: albedo multiplier and normal/roughness. */
export type ActorSurfaceKind='skin'|'hair'|'linen'|'coat'|'hoof';
export const ACTOR_SURFACE_KINDS=['skin','hair','linen','coat','hoof'] as const;
export interface ActorSurfaceMaps {size:number;albedo:Uint8Array;normal:Uint8Array;roughness:Uint8Array}
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const frac=(x:number)=>x-Math.floor(x);
const hash=(x:number,y:number)=>frac(Math.sin(x*127.1+y*311.7+71.3)*43758.5453123);
function noise(u:number,v:number,scale:number){
 const x=u*scale,y=v*scale,ix=Math.floor(x),iy=Math.floor(y);
 const wrap=(n:number)=>((n%scale)+scale)%scale;
 let a=frac(x),b=frac(y);a=a*a*(3-2*a);b=b*b*(3-2*b);
 const h=(i:number,j:number)=>hash(wrap(i),wrap(j));
 return (1-b)*(h(ix,iy)*(1-a)+h(ix+1,iy)*a)+b*(h(ix,iy+1)*(1-a)+h(ix+1,iy+1)*a);
}
export function microSample(kind:ActorSurfaceKind,u:number,v:number){
 const low=noise(u,v,8),mid=noise(u,v,32),fine=noise(u,v,96);
 const tau=Math.PI*2;
 let h=0,tone=1,rough=.8;
 if(kind==='skin'){
   // Irregular pores, not regularly repeated black spots; no exaggerated noise.
   const pore=Math.max(0,(fine-.73)/.27)**2;
   h=.24*(mid-.5)-.47*pore;
   tone=.94+.09*low+.025*(fine-.5)-.025*pore;
   rough=.56+.14*mid-.045*pore;
 }else if(kind==='hair'||kind==='coat'){
   // Elongated directional fibre pattern, breaks up in broad locks.
   const phase=u*(kind==='hair'?44:56)+.16*Math.sin(tau*v*2)+.07*Math.sin(tau*v*5)+1.25*low+.38*mid;
   const strand=Math.sin(tau*phase)*(.38+.62*noise(u,v,16));
   h=.20*strand+.23*(fine-.5);tone=.93+.05*low+.021*strand+.025*mid;
   rough=(kind==='hair'?.55:.68)+.13*mid-.045*strand;
 }else if(kind==='linen'){
   const warp=Math.sin(tau*u*42),weft=Math.sin(tau*v*42);
   h=.15*(warp+weft)+.075*warp*weft+.09*(fine-.5);
   tone=.94+.035*low+.014*(warp+weft);rough=.79+.10*mid;
 }else{
   const ridge=Math.sin(tau*(u*16+.08*Math.sin(tau*v*3)));
   h=.30*ridge+.13*(fine-.5);tone=.91+.07*low+.025*ridge;rough=.60+.17*mid;
 }
 return {h,tone:clamp(tone,.78,1),rough:clamp(rough,.35,.94)};
}
export function makeActorSurfaceMaps(kind:ActorSurfaceKind,size=128):ActorSurfaceMaps{
 if(![64,128,256].includes(size))throw new Error('actor surface size must be 64, 128 or 256');
 const n=size*size*4,albedo=new Uint8Array(n),normal=new Uint8Array(n),roughness=new Uint8Array(n);
 const step=1/size,strength=kind==='skin'?.48:kind==='linen'?.85:.68;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)*step,v=(y+.5)*step,s=microSample(kind,u,v),i=(y*size+x)*4;
  const dx=(microSample(kind,u+step,v).h-microSample(kind,u-step,v).h)*strength;
  const dy=(microSample(kind,u,v+step).h-microSample(kind,u,v-step).h)*strength;
  const l=Math.hypot(dx,dy,1),byte=(q:number)=>Math.round(clamp(q)*255);
  albedo.set([byte(s.tone),byte(s.tone),byte(s.tone),255],i);
  normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],i);
  roughness.set([byte(s.rough),byte(s.rough),byte(s.rough),255],i);
 }
 return {size,albedo,normal,roughness};
}
