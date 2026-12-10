// M3.5 V9: offline regional ground art candidate, NOT authoritative biome logic.
// Inputs are dimensionless artist-controlled signals. World owns their mapping.
// IDs are study profiles, not production biome identifiers.
const ids=Object.freeze(["forest_loam","trail_clay","river_gravel","coastal_sand","limestone_outcrop","mossy_stone"]);
export const REGIONAL_SURFACES=ids;
export const REGION_PROFILES=Object.freeze({
 hammock:Object.freeze([.72,.08,.02,.02,.04,.12]),
 pine_flatwoods:Object.freeze([.31,.30,.04,.28,.04,.03]),
 wetland_margin:Object.freeze([.66,.04,.08,.03,.02,.17]),
 limestone_ridge:Object.freeze([.10,.07,.12,.03,.60,.08]),
 coastal_dune:Object.freeze([.02,.03,.10,.80,.04,.01])
});
const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=sat(x);return x*x*(3-2*x)};
function noise(x,z,seed,salt){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
 const h=(a,b)=>{let n=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul((seed|0)+salt,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
 return mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v);
}
export function regionalWeights(profile,x,z,signals={},seed=42,mode="regional"){
 const {moisture=.5,exposure=.5,trail=0}=signals;
 if(!Object.hasOwn(REGION_PROFILES,profile)||![x,z].every(Number.isFinite)||Math.abs(x)>1e7||Math.abs(z)>1e7||![moisture,exposure,trail].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Number.isSafeInteger(seed)||!["uniform","regional"].includes(mode))throw Error("invalid regional study input");
 // Uniform baseline is the same palette everywhere; not a production baseline.
 if(mode==="uniform")return [1/6,1/6,1/6,1/6,1/6,1/6];
 const base=REGION_PROFILES[profile],a=noise(x/4.8,z/4.8,seed,81),b=noise(x/1.25,z/1.25,seed,82);
 const factors=[.55+moisture+.5*(1-a),.6+.9*exposure+.45*b,.55+.7*exposure+.6*a,.6+.9*exposure+.5*(1-b),.45+1.2*exposure+.6*a,.45+1.3*moisture+.65*(1-b)];
 const scores=base.map((v,i)=>v*factors[i]),sum=scores.reduce((a,b)=>a+b,0);
 const t=smooth(trail)*.88;return scores.map((v,i)=>(1-t)*v/sum+(i===1?t:0));
}
// Continuous full blend for offline reference. No top-k hard switch or implied mobile budget.
export function mixRegionalMaterials(samples,weights){
 if(!Array.isArray(samples)||samples.length!==6||!Array.isArray(weights)||weights.length!==6||!weights.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error("invalid regional blend");
 const base=[0,0,0],n=[0,0,0];let ao=0,r2=0;
 for(let i=0;i<6;i++){const p=samples[i],w=weights[i];if(!p||!Array.isArray(p.base)||p.base.length!==3||!Array.isArray(p.normal)||p.normal.length!==3||!p.base.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!p.normal.every(Number.isFinite)||Math.abs(Math.hypot(...p.normal)-1)>1e-6||![p.ao,p.roughness].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error("invalid material sample");for(let j=0;j<3;j++){base[j]+=w*p.base[j];n[j]+=w*p.normal[j];}ao+=w*p.ao;r2+=w*p.roughness**2;}
 const len=Math.hypot(...n);return {base:base.map(sat),normal:len>1e-8?n.map(v=>v/len):[0,0,1],ao:sat(ao),roughness:Math.sqrt(sat(r2))};
}
