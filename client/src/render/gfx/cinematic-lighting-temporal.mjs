/** M3.7 temporal light policy. Renderer-independent; one instance per view, not per frame.
 * dt in seconds, positions in metres; adapters own fixed physical light objects.
 */
import {srgbToLinear} from './cinematic-lighting.mjs';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const valid3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const n=Math.hypot(...v);if(n<1e-9||!Number.isFinite(n))throw Error('Invalid direction');return v.map(x=>x/n);};
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const approach=(a,b,maxDelta)=>a+clamp(b-a,-maxDelta,maxDelta);
export const temporalDefaults=Object.freeze({enterRatio:.90,exitRatio:1.08,replaceMargin:.22,minScore:.002,holdSeconds:.40,fadeInSeconds:.35,fadeOutSeconds:.25,shadowHoldSeconds:.75});
/** Anchor in a stable light-plane lattice; preserve depth along light direction. Map size is pixels, span is full width in m. */
export function snapDirectionalAnchor(anchor,towardLight,span,mapSize){
 if(!valid3(anchor)||!valid3(towardLight)||!Number.isFinite(span)||span<=0||!Number.isInteger(mapSize)||mapSize<=0)throw Error('Invalid shadow anchor');
 const n=unit(towardLight),up=Math.abs(n[1])>.98?[0,0,1]:[0,1,0];
 const right=unit(cross(up,n)),vertical=unit(cross(n,right)),texel=span/mapSize;
 const u=dot(anchor,right),v=dot(anchor,vertical),du=Math.round(u/texel)*texel-u,dv=Math.round(v/texel)*texel-v;
 return {anchor:anchor.map((x,i)=>x+right[i]*du+vertical[i]*dv),right,vertical,towardLight:n,texel,offset:[du,dv]};
}
/** Edge fade is continuous, not a hard radius cutoff. Ranking score deliberately excludes flicker. */
function candidates(spec,sample,fixtures,viewer,config){
 const out=new Map();
 for(const f of fixtures){
  if(!f||typeof f.id!=='string'||!f.id||!valid3(f.position)||!Object.hasOwn(spec.fixtures,f.kind))continue;
  // Duplicate ids are invalid; reject all duplicates rather than depend on stream order.
  if(out.has(f.id)){out.set(f.id,null);continue;}
  const r=spec.fixtures[f.kind],d=Math.hypot(f.position[0]-viewer[0],f.position[1]-viewer[1],f.position[2]-viewer[2]);
  const gain=r.gain*sample.fixtureGain;
  const power=f.power===undefined?1:clamp(Number.isFinite(f.power)?f.power:0,0,1);
  const range=r.rangeM,edge=1-smooth((d/range-.70)/.30);
  out.set(f.id,{id:f.id,kind:f.kind,position:[...f.position],color:srgbToLinear(r.color),rangeM:range,gain:gain*power,
    distance:d,score:gain*power*Math.max(0,1-d/(range*config.exitRatio))**2,edge});
 }
 return out;
}
const empty=()=>({id:null,fixture:null,alpha:0,age:0,retiring:false});
export class TemporalFixturePool{
 constructor(config={}){
  this.config={...temporalDefaults,...config};this.slots=[];this.shadowIds=new Map();
 }
 reset(){this.slots=[];this.shadowIds.clear();}
 /** Hard cap changes override smooth fading (safety). Removed/despawned fixtures clear immediately. */
 step(spec,sample,fixtures,viewer,dt){
  if(!valid3(viewer)||!Number.isFinite(dt)||dt<0)throw Error('Invalid fixture tick');
  const q=sample.quality,c=this.config;
  const cap=Number.isInteger(q.localLights)?clamp(q.localLights,0,32):0;
  const shadowCap=Number.isInteger(q.localShadowLights)?clamp(q.localShadowLights,0,cap):0;
  while(this.slots.length<cap)this.slots.push(empty());this.slots.length=cap;
  if(!cap){this.shadowIds.clear();return [];}
  const all=candidates(spec,sample,fixtures,viewer,c);
  const ranked=[...all.values()].filter(f=>f&&f.distance<=f.rangeM*c.enterRatio&&f.score>=c.minScore).sort((a,b)=>b.score-a.score||(a.id<b.id?-1:a.id>b.id?1:0));
  const d=Math.min(dt,.1); // long app suspension must use reset(), not simulate a huge transition
  for(let i=0;i<cap;i++){
   const s=this.slots[i];if(s.id===null)continue;
   const f=all.get(s.id);
   if(!f||f.kind!==s.fixture.kind){this.slots[i]=empty();continue;}
   s.fixture=f;s.age+=d;
   if(f.distance>f.rangeM*c.exitRatio||f.gain<=0)s.retiring=true;
  }
  const occupied=new Set(this.slots.map(s=>s.id).filter(x=>x!==null));
  const challenger=ranked.find(f=>!occupied.has(f.id));
  if(challenger&&!this.slots.some(s=>s.id===null||s.retiring)){
   let weak=-1;
   for(let i=0;i<cap;i++){const s=this.slots[i];if(s.age>=c.holdSeconds&&(weak<0||s.fixture.score<this.slots[weak].fixture.score))weak=i;}
   if(weak>=0&&challenger.score>this.slots[weak].fixture.score*(1+c.replaceMargin)+c.minScore)this.slots[weak].retiring=true;
  }
  for(let i=0;i<cap;i++){
   const s=this.slots[i];if(s.id===null)continue;
   s.alpha=approach(s.alpha,s.retiring?0:1,d/(s.retiring?c.fadeOutSeconds:c.fadeInSeconds));
   if(s.retiring&&s.alpha<=1e-9){occupied.delete(s.id);this.slots[i]=empty();}
  }
  for(let i=0;i<cap;i++)if(this.slots[i].id===null){
   const f=ranked.find(x=>!occupied.has(x.id));
   if(f){this.slots[i]={id:f.id,fixture:f,alpha:0,age:0,retiring:false};occupied.add(f.id);}
  }
  // Shadow is sticky; never enable more shadow lights than the current tier. Fade-out slots may retain until dark.
  const eligible=this.slots.filter(s=>s.id!==null&&s.alpha>.15&&s.fixture.edge>0&&s.fixture.gain>0);
  const live=new Set(eligible.map(s=>s.id));
  for(const [id,age] of this.shadowIds)if(!live.has(id))this.shadowIds.delete(id);else this.shadowIds.set(id,age+d);
  while(this.shadowIds.size>shadowCap)this.shadowIds.delete([...this.shadowIds.keys()].at(-1));
  const choices=eligible.filter(s=>!s.retiring).sort((a,b)=>b.fixture.score-a.fixture.score||(a.id<b.id?-1:a.id>b.id?1:0));
  for(const s of choices)if(this.shadowIds.size<shadowCap&&!this.shadowIds.has(s.id))this.shadowIds.set(s.id,0);
  if(shadowCap&&this.shadowIds.size===shadowCap){
   const best=choices.find(s=>!this.shadowIds.has(s.id));
   let weak=null;for(const s of eligible)if(this.shadowIds.has(s.id)&&this.shadowIds.get(s.id)>=c.shadowHoldSeconds&&(!weak||s.fixture.score<weak.fixture.score))weak=s;
   if(best&&weak&&best.fixture.score>weak.fixture.score*(1+c.replaceMargin)+c.minScore){this.shadowIds.delete(weak.id);this.shadowIds.set(best.id,0);}
  }
  return this.slots.map((s,slot)=>s.id===null?{slot,id:null,intensity:0,shadow:false}:{
   slot,id:s.id,position:[...s.fixture.position],color:[...s.fixture.color],rangeM:s.fixture.rangeM,
   intensity:s.fixture.gain*smooth(s.alpha)*s.fixture.edge,alpha:s.alpha,shadow:this.shadowIds.has(s.id)});
 }
}
