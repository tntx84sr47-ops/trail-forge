/** M3.7 offline SDR display study. Scene-linear RGB in, display-linear RGB out.
 * Not an ACES implementation, not a native shader or display calibration.
 * Apply once after lighting and exposure; no material/albedo changes.
 */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const luma=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
export const referenceCurve=x=>clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14));
const anchor=.18,anchorOut=referenceCurve(anchor),k=anchor*(1/anchorOut-1);
export const shoulderCurve=x=>x/(x+k);
const validate=(rgb,ev)=>{
 if(!Array.isArray(rgb)||rgb.length!==3||!rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=65504)||!Number.isFinite(ev)||Math.abs(ev)>.65)throw Error('Invalid HDR sample');
};
export function mapDisplay(rgb,ev=0,mode='candidate'){
 validate(rgb,ev);const c=rgb.map(x=>x*2**ev);
 if(mode==='reference')return c.map(referenceCurve);
 if(mode!=='candidate')throw Error('Unknown display mode');
 const Y=luma(c);if(Y<=0)return [0,0,0];
 const t=shoulderCurve(Y);
 // Preserve chromatic direction by scaling all channels together first.
 // If out of gamut, compress chroma toward equal-luma gray, not individual channels.
 const scaled=c.map(x=>x/(Y+k)),peak=Math.max(...scaled);
 // Reserve SDR highlight headroom for saturated colors when luminance permits.
 // Above the knee the chroma excursion approaches the ceiling smoothly.
 // Smoothly release headroom near white rather than create a threshold discontinuity.
 const h=clamp((t-.95)/.05),ceiling=1-.015*(1-h*h*(3-2*h)),span=ceiling-t,excursion=peak-t;
 let chroma=1;
 if(excursion>0&&span>0){
  const q=excursion/span,knee=.82;
  if(q>knee)chroma=(knee+(1-knee)*(-Math.expm1(-(q-knee)/(1-knee))))/q;
 }
 return scaled.map(x=>clamp(t+(x-t)*chroma));
}
export function encodeSDR(rgb){
 return rgb.map(x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
}
export function displayMetrics(pixels){
 if(!Array.isArray(pixels)||!pixels.length)throw Error('Empty sample');
 let clipped=0,nearBlack=0,white=0;
 for(const p of pixels){
  if(!Array.isArray(p)||p.length!==3||!p.every(x=>Number.isInteger(x)&&x>=0&&x<=255))throw Error('Invalid SDR pixel');
  if(p.some(x=>x===255))clipped++;
  if(Math.max(...p)<=5)nearBlack++;
  if(Math.min(...p)>=250)white++;
 }
 return {samples:pixels.length,channelClipFraction:clipped/pixels.length,nearBlackFraction:nearBlack/pixels.length,nearWhiteFraction:white/pixels.length};
}
