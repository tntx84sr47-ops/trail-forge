/** Offline highlight chroma experiment. Applies uniformly to all materials.
 * Input is display-linear RGB AFTER tone mapping. No exposure, skin classification,
 * material mutation, or runtime installation. Luminance is preserved. */
import {luma} from './display-tone-reference.mjs';
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function highlightChroma(rgb,{start=.28,end=.72,maxReduction=.25}={}){
 if(!Array.isArray(rgb)||rgb.length!==3||!rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||![start,end,maxReduction].every(Number.isFinite)||start<0||end>1||start>=end||maxReduction<0||maxReduction>1)throw Error('Invalid chroma input');
 const y=luma(rgb),t=smooth((y-start)/(end-start)),scale=1-maxReduction*t;
 return rgb.map(x=>Math.max(0,Math.min(1,y+(x-y)*scale)));
}
/** Hair fiber lobe shape for an isolated diagnostic; not a complete BRDF.
 * Tangent must be a validated strand direction. Reversing its sign is invariant.
 * This is a bounded blend, not a second additive specular contribution. */
export function hairFiberLobe(tangent,halfVector,isotropic,{strength=.45,exponent=12}={}){
 const unit=v=>{if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('Invalid vector');const n=Math.hypot(...v);if(!Number.isFinite(n)||n<1e-9)throw Error('Invalid vector');return v.map(x=>x/n);};
 if(![isotropic,strength,exponent].every(Number.isFinite)||isotropic<0||isotropic>1||strength<0||strength>1||exponent<1||exponent>128)throw Error('Invalid lobe');
 const t=unit(tangent),h=unit(halfVector),d=Math.max(-1,Math.min(1,t.reduce((s,x,i)=>s+x*h[i],0)));
 const fiber=(Math.max(0,1-d*d))**(exponent*.5);
 return (1-strength)*isotropic+strength*fiber;
}
