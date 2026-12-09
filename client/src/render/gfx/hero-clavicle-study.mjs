/** Visual-only clavicle/upper-shirt response; no skeletal joint changes. */
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function shoulderLift(q,side){
 if(q.length!==4||!q.every(Number.isFinite))return 0;
 const l=Math.hypot(...q);if(l<1e-8)return 0;
 const [x,y,z,w]=q.map(v=>v/l),dx=2*(z*w-x*y),dy=-1+2*(x*x+z*z),dz=-2*(y*z+x*w);
 // A raised arm lifts the nearby upper fabric; pure axial twist has no effect.
 return smooth((Math.max(0,side*dx)+.30*Math.abs(dz)+.25*(1+dy)-.05)/.82);
}
export function clavicleWarp(x,y,z,side){
 const s=side<0?-1:1,u=x*s;
 const m=smooth((u-.075)/.13)*smooth((.36-u)/.07)*smooth((y-.36)/.105)*smooth((.605-y)/.075);
 const depth=.80+.20*smooth((z+.12)/.24);
 return [x+s*.007*m,y+.012*m*depth,z+.003*m*smooth((z+.03)/.13)];
}
