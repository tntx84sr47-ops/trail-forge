/** Experimental mid tier uses at most one existing far slot. No extra residents. */
export function midCandidate<T extends { id: string; d: number }>(items: readonly T[], previous: string | null, enabled: boolean, pressure: number): string | null {
  if (!enabled || pressure !== 0) return null;
  const held=items.find(x=>x.id===previous && Number.isFinite(x.d) && x.d<=24);
  if(held)return held.id;
  let best:T|null=null;
  for(const x of items){
    if(!Number.isFinite(x.d)||x.d<0||x.d>18)continue;
    if(!best||x.d<best.d||(x.d===best.d&&x.id<best.id))best=x;
  }
  return best?.id??null;
}
export interface MidPose { torsoX:number; torsoY:number; headY:number; hipL:number; hipR:number; kneeL:number; kneeR:number; armL:number; armR:number; elbowL:number; elbowR:number }
export function midPose(anim:string,cargo:boolean,t:number,seed:number,ageScale:number):MidPose {
  const phase=(Number.isFinite(t)?t:0)*(7.6+seed*.8)+seed*Math.PI*2;
  const moving=anim==='walk'&&!cargo;
  const age=Math.max(.62,Math.min(1,ageScale));
  const swing=moving?Math.sin(phase)*.32*age:0;
  const knee=moving?.32*age:0;
  const idle=anim==='idle'&&!cargo;
  return {torsoX:moving?.025:0,torsoY:moving?-.04*Math.sin(phase)*age:0,
    headY:idle?Math.sin(phase*.12)*.07:0,
    hipL:swing,hipR:-swing,kneeL:Math.max(0,-Math.cos(phase))*knee,kneeR:Math.max(0,Math.cos(phase))*knee,
    armL:-swing*.8,armR:swing*.8,elbowL:moving?-.12:0,elbowR:moving?-.12:0};
}
export function easeMid(current:number,target:number,dt:number):number {
  const elapsed=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
  return current+(target-current)*(1-Math.exp(-elapsed*14));
}
