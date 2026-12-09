/** M3.7 — deterministic portable art lighting. No renderer, game state, or clock ownership. */
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>t<=0?a:t>=1?b:a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const finite=(x,fallback)=>Number.isFinite(x)?x:fallback;
export const wrapHour=h=>((finite(h,13)%24)+24)%24;
export function srgbToLinear(hex){
 if(!/^#[0-9a-f]{6}$/i.test(hex))throw new Error('Invalid sRGB color '+hex);
 return [1,3,5].map(i=>{const c=parseInt(hex.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
}
const mix3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const colorMix=(a,b,t)=>mix3(srgbToLinear(a),srgbToLinear(b),t);
const normalize=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
const DEG=Math.PI/180;
/** Stylized solar track, fixed latitude art direction, not astronomical ephemeris. */
function direction(hour,moon=false){
 const phase=(wrapHour(hour+(moon?12:0))-6)*Math.PI/13;
 const altitude=Math.max(3*DEG,Math.sin(phase)*57*DEG);
 const azimuth=(90+180*clamp(phase/Math.PI,0,1))*DEG;
 return normalize([Math.sin(azimuth)*Math.cos(altitude),Math.sin(altitude),-Math.cos(azimuth)*Math.cos(altitude)]);
}
function keyPair(keys,h){
 let i=keys.findIndex(k=>k.hour>h);
 if(i===-1)i=keys.length;
 const a=keys[i-1]??keys[keys.length-1],b=keys[i%keys.length];
 const end=i===keys.length?b.hour+24:b.hour;
 return [a,b,smooth((h-a.hour)/(end-a.hour))];
}
export function sampleLighting(spec,{hour=13,weather='clear',nextWeather=weather,weatherMix=0,zone='camp',tier='medium'}={}){
 const h=wrapHour(hour),[a,b,t]=keyPair(spec.keys,h);
 const w0=spec.weather[weather]??spec.weather.clear,w1=spec.weather[nextWeather]??w0,wt=smooth(finite(weatherMix,0));
 const w=k=>mix(w0[k],w1[k],wt),k=name=>mix(a[name],b[name],t);
 const z=spec.zones[zone]??spec.zones.camp,q=spec.tiers[tier]??spec.tiers.medium;
 const tint=colorMix(w0.tint,w1.tint,wt),tintMix=w('tintMix');
 const col=name=>mix3(colorMix(a[name],b[name],t),tint,tintMix);
 // Limit direct sun to above-horizon twilight; never add a second shadow caster.
 const daylight=smooth((h-5.5)/1)*smooth((19.5-h)/1);
 const sun=k('sun')*w('sun')*daylight,moon=k('moon')*w('moon')*(1-daylight);
 const sky=Math.max(spec.limits.minSky,k('sky')*w('sky')*z.ambient);
 const exposureEV=clamp(k('exposureEV')+w('ev')+z.ev,-spec.limits.maxExposureEV,spec.limits.maxExposureEV);
 const extinction=clamp((k('fogExtinction')+w('extinctionAdd'))*z.fog,0,spec.limits.maxFogExtinction);
 return {hour:h,sun,moon,sky,exposureEV,exposureGain:2**exposureEV,extinction,
  fogExp2Density:Math.sqrt(extinction/spec.referenceDistanceM),
  sunDirection:direction(h),moonDirection:direction(h,true),
  sunColor:col('sunColor'),moonColor:col('moonColor'),skyColor:col('skyColor'),
  groundColor:col('groundColor'),horizonColor:col('horizonColor'),
  fixtureGain:z.fixtureGain,quality:{...q}};
}
/** Remember previous choice in adapter; exactly one directional shadow source, or none. */
export function chooseShadow(sample,previous='none',hysteresis=.12){
 if(!sample.quality.shadowMap)return 'none';
 const {sun,moon}=sample;
 if(Math.max(sun,moon)<.025)return 'none';
 if(previous==='sun'&&sun>=.025&&moon<sun+hysteresis)return 'sun';
 if(previous==='moon'&&moon>=.025&&sun<moon+hysteresis)return 'moon';
 return sun>=moon?'sun':'moon';
}
/** Stable ranked fixtures. Existing emissive material remains visible on every tier. */
export function selectFixtures(spec,sample,fixtures,viewer){
 if(!Array.isArray(viewer)||viewer.length!==3||viewer.some(v=>!Number.isFinite(v)))throw new Error('Invalid viewer');
 const seen=new Set();
 const ranked=[];
 for(const f of fixtures){
  const recipe=spec.fixtures[f.kind];
  if(!recipe||typeof f.id!=='string'||!f.id||seen.has(f.id)||!Array.isArray(f.position)||f.position.length!==3||f.position.some(v=>!Number.isFinite(v)))continue;
  seen.add(f.id);
  const distance=Math.hypot(...f.position.map((v,i)=>v-viewer[i]));
  if(distance>recipe.rangeM)continue;
  const gain=recipe.gain*sample.fixtureGain,score=gain*(1-distance/recipe.rangeM)**2;
  ranked.push({id:f.id,position:[...f.position],color:srgbToLinear(recipe.color),gain,rangeM:recipe.rangeM,score});
 }
 ranked.sort((a,b)=>b.score-a.score||(a.id<b.id?-1:a.id>b.id?1:0));
 return ranked.slice(0,sample.quality.localLights).map((f,i)=>({...f,shadow:i<sample.quality.localShadowLights}));
}
