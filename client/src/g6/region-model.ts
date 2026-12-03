/** G6 visual-only state, not persisted. Authoritative region state comes from O1. */
export const REGION_IDS=['crossroads','lake','forest','meadow','ridge','lighthouse','heart'] as const;
export type RegionId=typeof REGION_IDS[number];
export type RegionState='murk'|'clearing'|'clear';
export interface RegionBounds { id:RegionId; x:number; z:number; radius:number; lanternX:number; lanternZ:number; mapId:'moontrail'|'florida' }
export interface RegionProfile { ru:string; en:string; fog:string; light:string; ground:string; flowers:readonly number[]; dry:number; wet:number; decor:string }
export const PROFILES:Record<RegionId,RegionProfile>={
 crossroads:{ru:'Перекрёсток',en:'Crossroads',fog:'#8c7b9e',light:'#f5d49d',ground:'#b4ac78',flowers:[4,5,6],dry:1,wet:0,decor:'daisies, roadside grass, birds'},
 lake:{ru:'Озёрный',en:'Lake',fog:'#827baf',light:'#f9e2ad',ground:'#8fad8d',flowers:[7,6,5],dry:2,wet:1,decor:'reeds, lilies, shore birds'},
 forest:{ru:'Лесной',en:'Forest',fog:'#6e608e',light:'#e9d6a3',ground:'#91aa72',flowers:[8,4,6],dry:1,wet:0,decor:'ferns, woodland flowers, butterflies'},
 meadow:{ru:'Луговой',en:'Meadow',fog:'#9680aa',light:'#ffe1a3',ground:'#c4bc74',flowers:[4,5,9],dry:3,wet:0,decor:'wildflowers, wheat, butterflies'},
 ridge:{ru:'Горный',en:'Ridge',fog:'#777b99',light:'#f7ddbc',ground:'#aaa38a',flowers:[10,5,8],dry:2,wet:0,decor:'alpine flowers, moss, birds'},
 lighthouse:{ru:'Маяк Прибоя',en:'Surf Lighthouse',fog:'#8889b2',light:'#ffe3b1',ground:'#aab99a',flowers:[7,11,9],dry:2,wet:1,decor:'salt grass, coastal flowers, gulls'},
 heart:{ru:'Лунное сердце / Провал',en:'Moon Heart / Sink',fog:'#7967a7',light:'#f6dfbd',ground:'#a397b8',flowers:[8,10,11],dry:3,wet:0,decor:'moon flowers, fireflies, crystal moss'},
};
export const CLEAR_SECONDS=18;
export const clamp01=(v:number)=>Number.isFinite(v)?Math.min(1,Math.max(0,v)):0;
export function smooth(a:number,b:number,x:number):number {const t=clamp01((x-a)/Math.max(.0001,b-a));return t*t*(3-2*t);}
interface Cell { state:RegionState; progress:number; auto:boolean }
export interface RegionSample { id:RegionId|null; murk:number; clear:number; wave:number; edge:number }
const EMPTY:RegionSample={id:null,murk:0,clear:0,wave:0,edge:0};
export class RegionStateModel {
 private readonly cells=new Map<RegionId,Cell>();
 private bounds:RegionBounds[]=[];
 private map:'moontrail'|'florida'='moontrail';
 revision=0;
 configure(map:'moontrail'|'florida',bounds:readonly RegionBounds[]):void {
  const seen=new Set<RegionId>();const list:RegionBounds[]=[];
  for(const b of bounds){if(!REGION_IDS.includes(b.id)||b.mapId!==map||seen.has(b.id)||![b.x,b.z,b.radius,b.lanternX,b.lanternZ].every(Number.isFinite)||b.radius<2)continue;seen.add(b.id);list.push({...b});}
  this.map=map;this.bounds=list;this.revision++;
 }
 get mapId(){return this.map;}
 get definitions():readonly RegionBounds[]{return this.bounds;}
 /** O1 supplies progress. Omit progress only for presentation-only 18s playback. */
 setRegionState(id:RegionId,state:RegionState,progress?:number):void {
  if(!REGION_IDS.includes(id)||!['murk','clearing','clear'].includes(state))return;
  const old=this.cells.get(id);const auto=state==='clearing'&&progress===undefined;
  const p=state==='murk'?0:state==='clear'?1:progress===undefined?(old?.state==='clearing'?old.progress:0):clamp01(progress);
  this.cells.set(id,{state,progress:p,auto});if(!old)this.revision++;
 }
 reset():void {this.cells.clear();this.revision++;}
 update(dt:number):void {if(!Number.isFinite(dt)||dt<=0)return;for(const c of this.cells.values())if(c.auto){c.progress=Math.min(1,c.progress+Math.min(dt,.25)/CLEAR_SECONDS);if(c.progress>=1){c.state='clear';c.auto=false;}}}
 status(id:RegionId){const c=this.cells.get(id);return c?{state:c.state,progress:c.progress}:null;}
 sample(x:number,z:number):RegionSample {
  if(!Number.isFinite(x)||!Number.isFinite(z))return EMPTY;
  let best:RegionBounds|undefined,weight=0,dist=Infinity;
  for(const b of this.bounds){if(!this.cells.has(b.id))continue;const d=Math.hypot(x-b.x,z-b.z);const k=d/b.radius;const e=1-smooth(.82,1,k);if(e>0&&(e>weight||(e===weight&&k<dist))){best=b;weight=e;dist=k;}}
  if(!best)return EMPTY;
  const c=this.cells.get(best.id)!;const d=Math.hypot(x-best.lanternX,z-best.lanternZ);const reach=best.radius+Math.hypot(best.x-best.lanternX,best.z-best.lanternZ);const band=Math.max(2,Math.min(15,reach*.11));
  let clean:number,wave=0;
  if(c.state==='murk'||c.progress<=0)clean=0;else if(c.state==='clear'||c.progress>=1)clean=1;else{const front=c.progress*(reach+2*band)-band;clean=1-smooth(front-band,front+band,d);wave=(1-smooth(0,band,Math.abs(d-front)))*Math.min(1,c.progress*20,(1-c.progress)*20);}
  return {id:best.id,murk:weight*(1-clean),clear:weight*clean,wave:wave*weight,edge:weight};
 }
}
export const regionModel=new RegionStateModel();
export const setRegionState=(id:RegionId,state:RegionState,progress?:number)=>regionModel.setRegionState(id,state,progress);
export function natureGain(murk:number,bed:string):number {const k=clamp01(murk);return ['birds','night','frogs','cicadas'].includes(bed)?1-.96*k:bed==='water'?1-.5*k:1;}
let localMurk=0;
export function setRegionAudioSample(murk:number){localMurk=clamp01(murk);}
export function regionNatureGain(bed:string){return natureGain(localMurk,bed);}
/** At most two layers, no optional draw if previous base is already close to the cap. */
export function layerBudget(previousCalls:number,previousOwn:number,low:boolean):number {const base=Math.max(0,previousCalls-previousOwn);return Math.max(0,Math.min(low?1:2,Math.floor(145-base)));}
