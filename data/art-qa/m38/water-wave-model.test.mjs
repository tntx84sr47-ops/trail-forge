import assert from 'node:assert/strict';
import {waveSample,waveNormal,waterFresnel,WAVE_LAYERS} from './water-wave-model.mjs';
import {waveShaderSource} from './water-wave-shader.mjs';
export function testWaterWaves(){
 let checks=0,maxDerivativeError=0,maxNormalError=0;
 const ok=(v)=>{checks++;assert.ok(v,'wave assertion '+checks);};
 const close=(a,b,t=1e-6)=>ok(Math.abs(a-b)<t);
 const h=1e-5;
 for(let i=0;i<512;i++){
  const p={x:-82+(i*17.37)%500,z:-302+(i*31.19)%500,time:i*.137,depth:(i%21)/5,wind:(i%11)/10,heading:(i%17)*.37,quality:i%7,footprint:(i%8)*.013};
  const a=waveSample(p);ok(Math.abs(a.height)<=a.amplitudeBound+1e-12);ok(a.active<=p.quality);
  const n=waveNormal([.1,Math.sqrt(.98),.1],a);const e=Math.abs(Math.hypot(...n)-1);maxNormalError=Math.max(maxNormalError,e);ok(e<1e-12&&n[1]>0);
  for(const [axis,field] of [['x','dx'],['z','dz'],['time','dt']]){
   const d=(waveSample({...p,[axis]:p[axis]+h}).height-waveSample({...p,[axis]:p[axis]-h}).height)/(2*h);maxDerivativeError=Math.max(maxDerivativeError,Math.abs(d-a[field]));close(d,a[field],2e-6);
  }
  const near=waveSample({...p,depth:.05});ok(near.height===0&&near.dx===0&&near.dz===0);
  const far=waveSample({...p,footprint:1});ok(far.active===0);
  const q=Math.min(5,p.quality),a0=waveSample({...p,quality:q}),a1=waveSample({...p,quality:q+1e-5});close(a0.height,a1.height,1e-8);
 }
 close(waterFresnel(1),((1.333-1)/(1.333+1))**2);close(waterFresnel(0),1);
 for(let i=0;i<100;i++)ok(waterFresnel(i/100)>=waterFresnel((i+1)/100));
 for(const n of [2,4,6]){const s=waveShaderSource(n);ok((s.match(/float lod=/g)||[]).length===n);ok(s.includes('m38_fresnel'));ok(s.includes(String(WAVE_LAYERS[n-1].wavelength)));}
 return {checks,maxDerivativeError,maxNormalError};
}
console.log(JSON.stringify(testWaterWaves()));
