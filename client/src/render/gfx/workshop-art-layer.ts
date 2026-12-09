import * as THREE from 'three';
import { isWorkshop, selectWorkshopDetails, workshopDetail, workshopMode, type WorkshopDetail, type WorkshopId, type WorkshopMode } from './workshop-art-spec.ts';
import { buildWorkshopDecor, disposeWorkshopDecor } from './workshop-decor.ts';
import { WorkshopActivityArt } from './workshop-activity-art.ts';

export interface WorkshopViewSnapshot {
 uid:string;id:string;
 /** Real near-LOD mesh with centre origin. Do not attach to a shared prototype. */
 parent:THREE.Object3D; distance:number; done:boolean;
 working:boolean;style?:string;progress:number;duration:number;hot:boolean;
}
interface Entry{
 parent:THREE.Object3D;id:WorkshopId;mode:WorkshopMode;detail:Exclude<WorkshopDetail,'off'>;
 decor:THREE.Group;activity?:WorkshopActivityArt;
}
/** Opt-in owner-managed view. Sync only existing visible stations; the build owner
 * must release before disposing/replacing the near mesh, never from game rules.
 * No lights, particles, picking, collision or simulation. At most 6 extra
 * draw calls (3 stations * 2 draws); battery saver at most 2.
 */
export class WorkshopArtLayer {
 private entries=new Map<string,Entry>();
 private pressure=false;
 private cooldown=0;
 sync(snapshots:readonly WorkshopViewSnapshot[],previousCalls:number,dt:number,batterySaver=false):void{
   dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   this.cooldown=Math.max(0,this.cooldown-dt);
   if(!Number.isFinite(previousCalls)||previousCalls>=145){this.pressure=true;this.cooldown=3;}
   else if(previousCalls<=125&&this.cooldown===0)this.pressure=false;
   if(this.pressure){this.clear();return;}
   const byUid=new Map<string,WorkshopViewSnapshot>();
   for(const s of snapshots)if(s.done&&isWorkshop(s.id)&&s.parent.visible)byUid.set(s.uid,s);
   const candidates=Array.from(byUid.values()).flatMap(s=>isWorkshop(s.id)?[{uid:s.uid,id:s.id,distance:s.distance,done:s.done,working:s.working}]:[]);
   const selected=selectWorkshopDetails(candidates,previousCalls,batterySaver);
   const keep=new Set(selected.map(s=>s.uid));
   for(const uid of this.entries.keys())if(!keep.has(uid))this.release(uid);
   for(const s of selected){
     const snap=byUid.get(s.uid)!;const old=this.entries.get(s.uid);
     const detail=workshopDetail(s.distance,previousCalls,old?.detail??'off',batterySaver);
     if(detail==='off'){this.release(s.uid);continue;}
     // Do not switch the idle tabletop back to general the instant a craft finishes.
     const mode=workshopMode(s.id,snap.working?snap.style:old?.parent===snap.parent?old?.mode==='carpentry'?'carve':old?.mode==='textile'?'sew':old?.mode==='leather'?'scrape':undefined:undefined);
     let entry=old;
     if(!entry||entry.parent!==snap.parent||entry.id!==s.id||entry.mode!==mode||entry.detail!==detail){
       this.release(s.uid);
       const decor=buildWorkshopDecor(s.id,mode,detail);snap.parent.add(decor);
       const activity=detail==='near'?new WorkshopActivityArt(s.id,mode):undefined;
       if(activity)snap.parent.add(activity.group);
       entry={parent:snap.parent,id:s.id,mode,detail,decor,activity};this.entries.set(s.uid,entry);
     }
     entry.activity?.update({working:snap.working,progress:snap.progress,duration:snap.duration,hot:snap.hot,dt});
   }
 }
 release(uid:string):void{
   const old=this.entries.get(uid);if(!old)return;
   old.activity?.dispose();disposeWorkshopDecor(old.decor);this.entries.delete(uid);
 }
 count():number{return this.entries.size;}
 clear():void{for(const uid of this.entries.keys())this.release(uid);}
}
