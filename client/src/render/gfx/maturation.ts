/** REAL-1 candidate: visual maturation of a player-created hero, independent of real age / safety permissions.
 * Pure render inputs only. No gameplay buffs, hitbox changes, inventory writes or forced aging of existing profiles.
 * Lead must supply persisted origin and authoritative level; legacy/fixed profiles opt out.
 */
export type MaturationOrigin = 'new-life-teen' | 'new-life-adult' | 'fixed';
export const FULL_STATURE_LEVEL = 42;
/** Display only: never serialize the label as XP or a level identifier. */
export function formatCharacterLevel(level:number):string { return level===FULL_STATURE_LEVEL?'42.0':String(level); }
const AGE_STAGES = [[1,14],[5,15],[15,17],[25,18],[42,20],[50,21],[100,25],[150,28],[300,32],[1000,40]] as const;
export const LATE_LIFE_LEVELS = 100;
/** No default endpoint: the owner has not chosen where the final life stage occurs.
 * A configured endpoint is a visual milestone, never a maximum character level.
 */
export function lateLifeProgress(level:number, endpoint?:number):number {
  if(endpoint===undefined||!Number.isSafeInteger(endpoint)||endpoint<FULL_STATURE_LEVEL+LATE_LIFE_LEVELS||!Number.isFinite(level))return 0;
  const t=clamp((level-(endpoint-LATE_LIFE_LEVELS))/LATE_LIFE_LEVELS,0,1);
  return t*t*(3-2*t);
}
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function visualAge(level:number, origin:MaturationOrigin, chosenAge=25):number {
  const l=Number.isFinite(level)?Math.max(1,level):1;
  const base=Number.isFinite(chosenAge)?clamp(chosenAge,2,85):25;
  if(origin==='fixed')return base;
  let age:number=14;
  const end=AGE_STAGES[AGE_STAGES.length-1]!;
  if(l>=end[0])age=end[1]+5*(1-Math.exp(-(l-end[0])/1800));
  else for(let i=1;i<AGE_STAGES.length;i++){
    const a=AGE_STAGES[i-1]!,b=AGE_STAGES[i]!;
    if(l<=b[0]){age=lerp(a[1],b[1],(l-a[0])/(b[0]-a[0]));break;}
  }
  const adultBase=Math.max(18,base);
  return origin==='new-life-adult'?adultBase+(Math.max(adultBase,45)-adultBase)*clamp((age-14)/31,0,1):age;
}
export function maturationVisual(level:number,origin:MaturationOrigin,chosenAge=25,lateLifeEndpoint?:number){
  const baseAge=visualAge(level,origin,chosenAge);
  const late=origin==='fixed'?0:lateLifeProgress(level,lateLifeEndpoint);
  // Age and stature are separate: shortening in old age does not rejuvenate the face.
  const age=lerp(baseAge,Math.max(baseAge,80),late);
  // Factors relative to the chosen adult mesh dimensions, not a uniform scale on the entire skeleton.
  // Fixed profiles keep their existing rigs unchanged.
  if(origin==='fixed')return {age,height:1,shoulder:1,torso:1,faceMaturity:0,ageDetail:0,voiceMaturity:0,adult:0,lateLife:0};
  const l=Number.isFinite(level)?Math.max(1,level):1;
  // Smooth, strictly increasing before 42; exact full stature from 42 onward.
  const t=clamp((l-1)/(FULL_STATURE_LEVEL-1),0,1);
  const growth=origin==='new-life-adult'?1:t*t*(3-2*t);
  const adult=clamp((age-18)/10,0,1);
  return {age,height:lerp(lerp(.89,1,growth),.89,late),shoulder:lerp(.86,1.035,growth),
    torso:lerp(.88,1.025,growth),faceMaturity:clamp((age-14)/14,0,1),
    ageDetail:clamp((age-28)/17,0,1),voiceMaturity:clamp((age-14)/6,0,1),adult,lateLife:late};
}
