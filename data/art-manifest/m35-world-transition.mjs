// M3.5 V8: metric, bounded edge breakup for an authoritative signed-distance field.
// Positive distance selects material B. Inputs are world meters, not chunk UVs.
// Offline reference only. Never use this mask to change collision or biome ownership.
export const TRANSITION_PROFILES=Object.freeze({
 woodland:Object.freeze({width:.55,jitter:.38,coarse:1.7,fine:.29}),
 shoreline:Object.freeze({width:.38,jitter:.22,coarse:1.2,fine:.21}),
 rock_moss:Object.freeze({width:.26,jitter:.18,coarse:.8,fine:.13})
});
const clamp=(v)=>Math.max(0,Math.min(1,v));
const smooth=(v)=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,z,seed,salt){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
 const h=(a,b)=>{let n=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul((seed|0)+salt,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
 return 2*mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v)-1;
}
export function transitionWeight(distance,x,z,footprint,profile="woodland",seed=42,mode="natural"){
 if(![distance,x,z,footprint].every(Number.isFinite)||Math.abs(x)>1e7||Math.abs(z)>1e7||footprint<=0||footprint>1e4||!Number.isSafeInteger(seed)||!Object.hasOwn(TRANSITION_PROFILES,profile)||!["plain","natural"].includes(mode))throw Error("invalid transition input");
 const p=TRANSITION_PROFILES[profile];
 // Fade subpixel perturbations; broaden the reference ramp with the footprint.
 const fade=scale=>1-smooth((footprint/scale-.2)/.8);
 const width=Math.hypot(p.width,footprint);
 const bound=p.jitter*(.72*fade(p.coarse)+.28*fade(p.fine));
 if(distance<=-width/2-bound)return 0;
 if(distance>=width/2+bound)return 1;
 const offset=mode==="natural"?p.jitter*(.72*fade(p.coarse)*noise(x/p.coarse,z/p.coarse,seed,61)+.28*fade(p.fine)*noise(x/p.fine,z/p.fine,seed,62)):0;
 // Return RAW weight: blendWorldMaterials already applies smoothstep.
 return clamp(.5+(distance+offset)/width);
}
