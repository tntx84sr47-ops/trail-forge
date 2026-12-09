/** M3.7 soft pre-fade and resource history invalidation, not a second governor.
 * Hard ceiling always wins. No old/new shadow maps or extra light slots.
 * A trusted host may announce a planned reduction while CURRENT cap still permits it.
 */
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const approach=(x,t,d)=>x+clamp(t-x,-d,d);
export function plannedFixtureCap(budget,now,currentCap){
 const p=budget?.prepare;
 if(!p||budget.thermal!=='nominal'||budget.memory!=='normal'||budget.batterySaver===true||budget.deviceLost!==false||budget.renderFailure!==false)return currentCap;
 if(!finite(now)||!finite(p.deadline)||now>=p.deadline||p.deadline>budget.expiresAt||!Number.isInteger(p.localLights)||p.localLights<0||p.localLights>=currentCap)return currentCap;
 return p.localLights;
}
export class LightingQualityContinuity{
 constructor(){this.reset();}
 reset(){this.scales=[];this.signature=null;this.source=null;}
 step(plan,commands,{budget=null,now=null,dt=0}={}){
  if(!plan.active||!commands){this.reset();return {fixtures:null,shadowHistoryReset:true,shadowResourceChanged:false,preparing:false};}
  const cap=plan.effects.fixtures==='m37'?plan.quality.localLights:0;
  const requested=plannedFixtureCap(budget,now,cap);
  const d=finite(dt)&&dt>=0?Math.min(dt,.1):0;
  // Preserve slots below the hard ceiling; trim immediately if the host lowers it.
  this.scales.length=Math.min(this.scales.length,cap);
  while(this.scales.length<cap)this.scales.push(1);
  const fixtures=commands.fixtures?.slice(0,cap).map((f,i)=>{
   this.scales[i]=approach(this.scales[i],i>=requested?0:1,d/(i>=requested?.30:.35));
   const scale=clamp(this.scales[i],0,1);
   return {...f,intensity:f.intensity*scale,shadow:f.shadow&&scale>0,qualityScale:scale};
  })??null;
  // Shadow lattice changes invalidate history; do not blend stale shadow maps.
  const signature=JSON.stringify([plan.effects.shadow,plan.quality.shadowMap,plan.quality.shadowSpanM,]);
  const resourceChanged=this.signature!==null&&this.signature!==signature;
  const source=commands.shadow?.source??'none';
  const shadowHistoryReset=this.signature===null||resourceChanged||this.source!==source;
  this.signature=signature;this.source=source;
  return {fixtures,shadowHistoryReset,shadowResourceChanged:resourceChanged,preparing:requested<cap,plannedFixtureCap:requested,hardFixtureCap:cap};
 }
}
