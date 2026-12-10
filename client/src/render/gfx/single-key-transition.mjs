/** Single directional key handover. Presentation only; seconds and relative gains.
 * Fade to zero before changing source. No second light, no sky update.
 * Static capture uses reset + first sample. Continuous caller supplies monotonic dt.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,t,delta)=>v+clamp(t-v,-delta,delta);
export class SingleKeyTransition {
 constructor(){this.reset();}
 reset(){this.source='none';this.gain=0;this.initialized=false;}
 step(sample,dt){
  const {sun,moon}=sample;
  if(![sun,moon,dt].every(Number.isFinite)||sun<0||moon<0||dt<0)throw Error('Invalid transition input');
  let target=Math.max(sun,moon)<.025?'none':sun>=moon?'sun':'moon';
  if(target!=='none'&&this.source==='sun'&&sun>=.025&&moon<sun+.12)target='sun';
  if(target!=='none'&&this.source==='moon'&&moon>=.025&&sun<moon+.12)target='moon';
  const desired=k=>k==='none'?0:sample[k];
  if(!this.initialized){this.initialized=true;this.source=target;this.gain=desired(target);return this.output();}
  const d=Math.min(dt,.1),rate=1.2;
  if(target!==this.source){
   this.gain=approach(this.gain,0,rate*d);
   if(this.gain<=1e-10){this.gain=0;this.source=target;}
  }else this.gain=approach(this.gain,desired(target),rate*d);
  return this.output();
 }
 output(){return {source:this.source,gain:this.gain,shadowEligible:this.source!=='none'&&this.gain>=.025};}
}
