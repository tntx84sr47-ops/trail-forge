/** M3.7 wet-light response — presentation only, consumes existing surface-moisture state.
 * Linear RGB, metres, seconds; no weather simulation, collision or water-level changes.
 * No modification of canonical PBR texture maps. No claim of engine integration.
 */
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=v=>{const n=Math.hypot(...v);return n>1e-9&&Number.isFinite(n)?v.map(x=>x/n):[0,1,0];};
export const wetOptics=Object.freeze({
 soil:{darken:.48,filmRoughness:.24,porosity:.85},
 sand:{darken:.36,filmRoughness:.28,porosity:.72},
 stone:{darken:.23,filmRoughness:.16,porosity:.22},
 wood:{darken:.32,filmRoughness:.22,porosity:.46},
 grass:{darken:.12,filmRoughness:.31,porosity:.16},
 leather:{darken:.24,filmRoughness:.26,porosity:.35},
 iron:{darken:0,filmRoughness:.13,porosity:0}
});
/** This adjusts an imported material's parameters, not the texture source.
 * Film remains dielectric even above metal. Adapter must use a separate coat
 * lobe if supported; do not increase substrate metalness to fake wetness.
 */
export function wetMaterial({kind='soil',albedo,roughness,metalness=0,wetness=0,shelter=0}){
 const p=wetOptics[kind]??wetOptics.soil;
 const w=clamp(wetness)*(1-clamp(shelter)),film=smooth((w-.12)/.72);
 const absorbed=w*(.35+.65*p.porosity);
 return {wetness:w,albedo:albedo.map(x=>clamp(x)*(1-p.darken*absorbed)),
  roughness:mix(clamp(roughness,.04,1),Math.min(clamp(roughness,.04,1),p.filmRoughness),film),
  metalness:clamp(metalness),coat:film*.85,coatRoughness:p.filmRoughness,coatF0:.02037};
}
/** Artist mask only. Require supplied depression, valid ground receiver,
 * drainage, and exclusion from standing water. Cannot invent puddles on slopes.
 * Signed depression depth from existing WORLD data; negative = above spill.
 */
export function puddleCoverage({wetness=0,depressionM=0,slopeDeg=0,drainage=0,material='soil',receiverValid=false,standingWater=false,shelter=0}){
 if(receiverValid!==true||standingWater||!['soil','sand','stone'].includes(material))return 0;
 if(![depressionM,slopeDeg].every(Number.isFinite)||depressionM<=0||slopeDeg<0||slopeDeg>=8)return 0;
 const w=clamp(wetness)*(1-clamp(shelter));
 return smooth((w-.55)/.35)*smooth(depressionM/.025)*(1-smooth(slopeDeg/8))*(1-clamp(drainage));
}
export function waterFresnel(cosTheta){return .02037+(1-.02037)*(1-clamp(cosTheta))**5;}
/** Mix only one verified reflection source with the substrate. No SSR fallback
 * fabrication: sky is the actual environment sample supplied by adapter.
 */
export function reflectedWater({body,sky,local,confidence=0,normal,view,coverage=1}){
 const n=unit(normal),v=unit(view),f=waterFresnel(dot(n,v))*clamp(coverage);
 const c=Array.isArray(local)&&local.length===3&&local.every(x=>Number.isFinite(x)&&x>=0)?clamp(confidence):0;
 const env=sky.map((x,i)=>mix(Math.max(0,x),c?local[i]:Math.max(0,x),c));
 return {fresnel:f,localConfidence:c,rgb:body.map((x,i)=>mix(Math.max(0,x),env[i],f))};
}
/** Stable world-space ripple field: analytical derivatives of band-limited waves.
 * The preview uses three waves, not individual raindrop collision simulation.
 * Time is externally supplied; no allocation of rain particles or textures.
 */
export function rainRipple(x,z,time,rain=0,distance=0,tier='medium'){
 const caps={low:0,medium:14,high:30,ultra:52},limit=caps[tier]??14;
 if(!limit||![x,z,time,distance].every(Number.isFinite))return [0,1,0];
 const gain=clamp(rain)*(1-smooth(Math.max(0,distance)/limit))*.024;
 let dx=0,dz=0;
 for(const [kx,kz,speed,a] of [[7.1,3.2,5.3,.5],[-4.3,6.5,4.7,.3],[2.7,-8.4,6.1,.2]]){
  const p=kx*x+kz*z-speed*time,c=Math.cos(p)*a*gain;
  dx+=kx*c;dz+=kz*c;
 }
 return unit([-dx,1,-dz]);
}
