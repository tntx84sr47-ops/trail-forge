/** M3.7 authored exposure/ambient adaptation. Not screen-space auto exposure.
 * One instance per camera. No readback, histogram, extra light or render pass.
 * Input from the existing sampler. Rates in EV/s; time in real seconds.
 */
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const approach=(a,b,delta)=>a+clamp(b-a,-delta,delta);
const validColor=c=>Array.isArray(c)&&c.length===3&&c.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
export const adaptationRates=Object.freeze({exposureUp:.45,exposureDown:1.5,ambientUp:.8,ambientDown:1.2,fog:.006,color:.45,maxDt:.1});
export class EnvironmentAdaptation{
 constructor(){this.reset();}
 reset(){this.state=null;}
 step(target,dt){
  if(!target||!Number.isFinite(dt)||dt<0||!Number.isFinite(target.exposureGain)||target.exposureGain<=0||!Number.isFinite(target.sky)||target.sky<.18||!Number.isFinite(target.extinction)||target.extinction<0||!validColor(target.skyColor)||!validColor(target.horizonColor))throw Error('Invalid environment target');
  const t={ev:clamp(Math.log2(target.exposureGain),-.65,.65),ambientEV:Math.log2(clamp(target.sky,.18,2)),extinction:clamp(target.extinction,0,.02),skyColor:[...target.skyColor],horizonColor:[...target.horizonColor]};
  const r=adaptationRates,d=Math.min(dt,r.maxDt);
  if(!this.state)this.state=t;
  else{
   const s=this.state;
   this.state={ev:approach(s.ev,t.ev,d*(t.ev>s.ev?r.exposureUp:r.exposureDown)),ambientEV:approach(s.ambientEV,t.ambientEV,d*(t.ambientEV>s.ambientEV?r.ambientUp:r.ambientDown)),extinction:approach(s.extinction,t.extinction,d*r.fog),skyColor:s.skyColor.map((v,i)=>approach(v,t.skyColor[i],d*r.color)),horizonColor:s.horizonColor.map((v,i)=>approach(v,t.horizonColor[i],d*r.color))};
  }
  const s=this.state;return {exposureEV:s.ev,exposureGain:2**s.ev,sky:2**s.ambientEV,extinction:s.extinction,skyColor:[...s.skyColor],horizonColor:[...s.horizonColor]};
 }
}
