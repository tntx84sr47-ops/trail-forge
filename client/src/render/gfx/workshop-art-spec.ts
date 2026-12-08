/** Visual-only station catalogue. Footprints are the existing buildable sizes.
 * No new build IDs, unlocks, collision, recipes or profession levels. */
export const WORKSHOP_IDS=['workbench','workbench_2','workbench_3','furnace','campfire'] as const;
export type WorkshopId=typeof WORKSHOP_IDS[number];
export type WorkshopMode='carpentry'|'textile'|'leather'|'kitchen'|'forge'|'general';
export type WorkshopDetail='near'|'mid'|'off';
export interface WorkshopSpec {size:readonly [number,number,number];tier:1|2|3;mode:WorkshopMode}
export const WORKSHOP_SPEC:Readonly<Record<WorkshopId,WorkshopSpec>>={
 workbench:{size:[1.4,1,.8],tier:1,mode:'general'},
 workbench_2:{size:[1.5,1.1,.9],tier:2,mode:'general'},
 workbench_3:{size:[1.6,1.2,1],tier:3,mode:'general'},
 furnace:{size:[1,1.2,1],tier:1,mode:'forge'},
 campfire:{size:[1,.4,1],tier:1,mode:'kitchen'}
};
export function isWorkshop(id:string):id is WorkshopId{return (WORKSHOP_IDS as readonly string[]).includes(id);}
export function workshopMode(id:WorkshopId,style:string|undefined):WorkshopMode{
 if(id==='furnace')return 'forge';
 if(id==='campfire')return 'kitchen';
 switch(style){
 case 'carve':case 'build':return 'carpentry';
 case 'sew':case 'twist':return 'textile';
 case 'scrape':return 'leather';
 default:return 'general';
 }
}
/** Hysteresis with the existing BuildView thresholds. Station overlay is optional
 * and never competes with base geometry. Hard caps apply after all other draws. */
export function workshopDetail(distance:number,previousCalls:number,prior:WorkshopDetail,batterySaver=false):WorkshopDetail{
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(previousCalls)||previousCalls>=145)return 'off';
 const near=batterySaver?10:15,mid=batterySaver?18:28;
 if(distance<=near+(prior==='near'?3:0)&&previousCalls<=125)return 'near';
 if(distance<=mid+(prior!=='off'?3:0)&&previousCalls<=136)return 'mid';
 return 'off';
}
export interface WorkshopCandidate {uid:string;id:WorkshopId;distance:number;working:boolean;done:boolean}
export function selectWorkshopDetails(candidates:readonly WorkshopCandidate[],previousCalls:number,batterySaver=false):WorkshopCandidate[]{
 if(!Number.isFinite(previousCalls)||previousCalls>=145)return [];
 const max=batterySaver?1:3;
 // Reserve at most two draws per selected station; active job wins only if nearby.
 const slots=Math.min(max,Math.max(0,Math.floor((145-previousCalls)/2)));
 return candidates.filter(c=>c.done&&Number.isFinite(c.distance)&&c.distance>=0&&c.distance<=(batterySaver?18:28))
   .sort((a,b)=>Number(b.working)-Number(a.working)||a.distance-b.distance||a.uid.localeCompare(b.uid)).slice(0,slots);
}
