/** Offline M3.7 interior/exterior study. Existing EnvironmentAdaptation owns time smoothing.
 * Spatial weights are authored inputs, not collision, portal, or raycast results.
 * Never changes the global directional light, slot budget, gameplay visibility or fog ownership. */
import {shadeActorProbe} from './actor-lighting-probe.mjs';
const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const rgb=v=>Array.isArray(v)&&v.length===3&&v.every(x=>finite(x,0,1));
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&Math.hypot(...v)>1e-9;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function validateTarget(t){
 if(!t||!finite(t.exposureGain,2**(-.65),2**.65)||!finite(t.sky,.18,2)||!finite(t.extinction,0,.02)||!rgb(t.skyColor)||!rgb(t.horizonColor))throw Error('Invalid adaptation target');
}
/** Signed distance across a doorway: negative outdoors, positive indoors. */
export function doorwayWeight(distance,halfWidth){
 if(!Number.isFinite(distance)||!finite(halfWidth,.05,10))throw Error('Invalid doorway input');
 return smooth(Math.max(0,Math.min(1,(distance/halfWidth+1)/2)));
}
/** Return a target for the ONE existing adaptation instance; no internal state. */
export function blendInteriorTarget(outside,inside,weight){
 validateTarget(outside);validateTarget(inside);
 if(!finite(weight,0,1))throw Error('Invalid interior weight');
 const geo=(a,b)=>weight===0?a:weight===1?b:2**mix(Math.log2(a),Math.log2(b),weight);
 return {exposureGain:geo(outside.exposureGain,inside.exposureGain),sky:geo(outside.sky,inside.sky),extinction:mix(outside.extinction,inside.extinction,weight),skyColor:outside.skyColor.map((v,i)=>mix(v,inside.skyColor[i],weight)),horizonColor:outside.horizonColor.map((v,i)=>mix(v,inside.horizonColor[i],weight))};
}
/** Reference probe only: indirect term once, direct terms add in linear space.
 * A zero-visibility source contributes nothing; visibility must come from host.
 * Inputs are already selected lights, including any admitted fire slot. */
export function mixedActorProbe(material,sources){
 if(!material||!rgb(material.albedo)||!vector(material.normal)||!vector(material.view)||!rgb(material.sky)||!rgb(material.ground)||!finite(material.ambient,0,2)||!finite(material.occlusion,0,1)||!finite(material.thickness,0,1)||!Array.isArray(sources)||sources.length>6)throw Error('Invalid probe inputs');
 const base=shadeActorProbe({...material,light:[0,1,0],direct:0});
 const direct=[0,0,0],seen=new Set();
 for(const s of sources){
  if(!s||typeof s.id!=='string'||!s.id||seen.has(s.id)||!vector(s.direction)||!rgb(s.color)||!finite(s.gain,0,16)||!finite(s.visibility,0,1))throw Error('Invalid source');
  seen.add(s.id);
  if(s.visibility===0||s.gain===0)continue;
  const c=shadeActorProbe({...material,light:s.direction,lightColor:s.color,direct:s.gain*s.visibility,ambient:0});
  for(let i=0;i<3;i++)direct[i]+=c[i];
 }
 return {indirect:base,direct,total:base.map((v,i)=>v+direct[i])};
}
