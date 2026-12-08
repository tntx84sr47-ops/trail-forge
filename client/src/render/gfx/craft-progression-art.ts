/** Read-only craft progression presentation. The simulation owns XP, recipe and grade.
 * A cancelled job or a client-side animation may never grant experience or roll loot.
 */
import {RECIPES} from '@shared/data.ts';
import {craftProf,profProgress} from '@shared/professions.ts';
import {skillPointsFree,rangedRank} from '@shared/skills.ts';
import type {GameState} from '@shared/types.ts';
const cap=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
export function craftProgressView(s:GameState,recipeId?:string){
 const job=s.craftQueue?.[0],recipe=RECIPES.find(r=>r.id===(recipeId??job?.recipeId));
 const p=craftProf(recipe),profession=p?profProgress(s,p,s.player.id):null;
 const v=s.vitals;
 return {recipeId:recipe?.id??null,output:recipe?.output??null,station:recipe?.meta?.station??null,
  queueCount:s.craftQueue?.length??0,progress:job&&job.recipeId===recipe?.id?cap(job.progress/Math.max(.001,job.duration)):0,
  remaining:job&&job.recipeId===recipe?.id?Math.max(0,job.duration-job.progress):0,
  level:v.level,xp:v.xp,xpToNext:v.xpToNext,levelFraction:cap(v.xp/Math.max(1,v.xpToNext)),
  professionName:p??null,profession,professionFraction:profession?profession.next===null?1:cap((profession.xp-profession.from)/Math.max(1,profession.next-profession.from)):null,
  freeSkillPoints:skillPointsFree(s,s.player.id),marksmanRank:rangedRank(s,s.activeId,'sling')};
}
export type CraftProgressView=ReturnType<typeof craftProgressView>;
/** Use the confirmed grade event only; no random generation, no synthetic XP. */
export function craftReceipt(ev:{type:string;key?:string;args?:Record<string,unknown>}){
 if(ev.type!=='toast'||!ev.key?.startsWith('toast.crafted_grade'))return null;
 const item=String(ev.args?.item??''),grade=Number(ev.args?.grade);
 if(!item||!Number.isInteger(grade)||grade<0||grade>4)return null;
 return {item,grade};
}
