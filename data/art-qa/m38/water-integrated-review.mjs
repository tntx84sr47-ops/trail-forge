// Offline integration only: explicit providers, no ownership of world state or clocks.
import {waveSample,waveNormal,WAVE_TIERS} from './water-wave-model.mjs';
import {waterColumn} from './water-column-optics.mjs';
import {waterOpticsEnvironment} from './water-optics-environment.mjs';
import {shorelineFoam} from './water-interaction-sampler.mjs';
import {causticSample} from './water-caustics.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export const WATER_REVIEW_TIERS=Object.freeze({
 mobile:Object.freeze({waves:WAVE_TIERS.mobile,rain:'low',caustics:false}),
 balanced:Object.freeze({waves:WAVE_TIERS.balanced,rain:'medium',caustics:false}),
 high:Object.freeze({waves:WAVE_TIERS.high,rain:'high',caustics:true})
});
// Packed normalized U8 masks: two bytes/vertex; decode in shader or upload as RG8.
export function packWaterMasks(mesh){
 const n=mesh.p.length/3;if(!Number.isInteger(n)||mesh.foam.length!==n||mesh.roughness.length!==n)throw Error('mask layout');
 const data=new Uint8Array(n*2);
 for(let i=0;i<n;i++)for(const [j,a] of [[0,mesh.foam],[1,mesh.roughness]]){
  const x=a[i];if(!Number.isFinite(x)||x<0||x>1)throw Error('mask bounds');data[2*i+j]=Math.round(x*255);
 }
 return data;
}
export function sampleIntegratedWater(p,{rainRipple}={}){
 const {x,z,time,depth,flow,normal,view,roughness,bottomAlbedo,lighting,wind,heading,footprint=0,turbidity=0,rain=0,distance=0,tier='mobile',receiverValid=false,localReflection=null,reflectionConfidence=0}=p;
 const q=WATER_REVIEW_TIERS[tier];if(!q||!Array.isArray(flow)||flow.length!==2||!flow.every(Number.isFinite)||!Number.isFinite(rain)||rain<0||rain>1||!Number.isFinite(distance)||distance<0)throw Error('invalid water review inputs');
 const w=waveSample({x,z,time,depth,wind,heading,quality:q.waves,footprint}),n=waveNormal(normal,w);
 // Existing rain provider, combined as slopes once. Never invent precipitation events.
 const rr=q.rain==='low'||rain===0? [0,1,0] : (typeof rainRipple==='function'?rainRipple(x,z,time,rain,distance,q.rain):[0,1,0]);
 if(!Array.isArray(rr)||rr.length!==3||!rr.every(Number.isFinite)||rr[1]<=0)throw Error('invalid rain normal');
 const combined=waveNormal(n,{dx:-rr[0]/rr[1],dz:-rr[2]/rr[1]});
 const env=waterOpticsEnvironment(lighting,bottomAlbedo);
 const caustic=q.caustics?causticSample({x,z,time,depth,wind,heading,quality:q.waves,footprint,turbidity,lighting,receiverValid},waveSample):{gain:1,valid:false};
 // Do not apply the forward caustic signal to a receiver without inverse mapping.
 const optics=waterColumn({depth,normal:combined,view,roughness,turbidity,lighting,...env,localReflection,reflectionConfidence});
 const foam=shorelineFoam({x,z,time,depth,flowMagnitude:Math.hypot(...flow),rain,footprint});
 return {normal:combined,optics,foam,causticDiagnostic:caustic,causticApplied:false,rainProviderUsed:q.rain!=='low'&&rain>0&&typeof rainRipple==='function',tier};
}
