/** M3.7 forest lighting — pure, renderer-independent artistic reference.
 * All RGB is linear. Optical depth is dimensionless. No world/visibility mutation.
 */
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const finite=(v,d)=>Number.isFinite(v)?v:d;
const unit=v=>{const n=Math.hypot(...v);return n>1e-9&&Number.isFinite(n)?v.map(x=>x/n):[0,1,0];};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const foliageOptics=Object.freeze({
 broadleaf:{extinction:[2.25,1.10,2.75],transmission:.34,wrap:.24},
 needle:{extinction:[2.65,1.85,3.1],transmission:.14,wrap:.12},
 wetleaf:{extinction:[2.45,1.25,2.7],transmission:.28,wrap:.20},
 palm:{extinction:[2.40,1.20,2.65],transmission:.30,wrap:.22},
 grass:{extinction:[1.90,1.0,2.35],transmission:.28,wrap:.20}
});
/** Two-sided diffuse + forward transmission; no additional point light, no view-dependent fake rim.
 * Front and back shares sum to <=1 of the incoming direct scalar per channel.
 * ShadowVisibility must be supplied by the real renderer. */
export function leafLight({kind='broadleaf',normal,light,albedo,thickness=.55,shadowVisibility=1,wetness=0}){
 const p=foliageOptics[kind]??foliageOptics.broadleaf,n=unit(normal),l=unit(light),nl=dot(n,l);
 const front=clamp((nl+p.wrap)/(1+p.wrap)),back=clamp(-nl);
 const wet=clamp(finite(wetness,0)),th=clamp(finite(thickness,.55),.05,2),visibility=clamp(finite(shadowVisibility,0));
 const reflected=[],transmitted=[];
 for(let i=0;i<3;i++){
  const base=clamp(finite(albedo[i],0));
  const tr=p.transmission*Math.exp(-p.extinction[i]*th)*(1-.22*wet);
  transmitted.push(visibility*back*tr);
  reflected.push(visibility*front*base*(1-tr)*(1-.16*wet));
 }
 return {reflected,transmitted,total:reflected.map((x,i)=>x+transmitted[i])};
}
/** Ray/ellipsoid optical path through authored crown bounds. Not a replacement for mesh shadows.
 * Only for offline study or verified low-cost indirect light field, never stack on real direct shadows.
 */
export function crownPath(origin,direction,crown){
 if(!crown||!Array.isArray(crown.center)||!Array.isArray(crown.radii)||crown.center.length!==3||crown.radii.length!==3||!crown.center.every(Number.isFinite)||!crown.radii.every(x=>Number.isFinite(x)&&x>0))return 0;
 const d=unit(direction),o=origin.map((x,i)=>(x-crown.center[i])/crown.radii[i]),v=d.map((x,i)=>x/crown.radii[i]);
 const a=dot(v,v),b=dot(o,v),c=dot(o,o)-1,disc=b*b-a*c;
 if(disc<=0)return 0;
 const root=Math.sqrt(disc),entry=(-b-root)/a,exit=(-b+root)/a;
 return Math.max(0,exit-Math.max(0,entry));
}
export function canopyVisibility(origin,towardLight,crowns,{extinction=.7,floor=.12}={}){
 const n=unit(towardLight);if(n[1]<=0)return {depth:0,direct:0,indirect:1};
 let depth=0;
 for(const c of crowns){const density=clamp(finite(c?.density,0),0,1);if(density>0)depth+=crownPath(origin,n,c)*density;}
 const transmission=Math.exp(-Math.max(0,finite(extinction,.7))*depth);
 // Indirect loss is weaker than a directional shadow; floor is artistic.
 return {depth,direct:transmission,indirect:clamp(finite(floor,.12))+(1-clamp(finite(floor,.12)))*Math.exp(-.22*depth)};
}
/** Height-aware, bounded aerial perspective. Analytical exponential density integral.
 * Only blend with the scene once; not an additive fake fog pass. */
export function aerialPerspective(distance,fromY,toY,{extinction=.012,heightFalloff=.075,baseY=0,maxOpacity=.88}={}){
 const d=Math.max(0,finite(distance,0)),h0=Math.max(0,finite(fromY,0)-baseY),h1=Math.max(0,finite(toY,0)-baseY);
 const k=Math.max(0,finite(heightFalloff,.075)),dh=k*(h1-h0);
 const average=Math.abs(dh)<1e-5?Math.exp(-k*h0):Math.exp(-k*h0)*(-Math.expm1(-dh))/dh;
 return Math.min(clamp(finite(maxOpacity,.88)),1-Math.exp(-Math.max(0,finite(extinction,0))*d*clamp(average)));
}
export function foliageDetail(distance,tier='medium'){
 const d=Math.max(0,finite(distance,1e9)),limits={low:[0,0],medium:[12,28],high:[24,55],ultra:[38,85]};
 const [a,b]=limits[tier]??limits.medium;return b===0?0:1-smooth((d-a)/(b-a));
}
