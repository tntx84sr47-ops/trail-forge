import type { BuildId } from './data.ts';
import type { PlacedBuild } from './types.ts';
import { hpOf, isPlayerBuilt } from './building.ts';

/** Proposed modular grid. Legacy pieces keep their transforms; sockets use the actual
 * two-metre foundation dimensions and 2.2-metre wall height, not a prefab footprint.
 * This is a pure preview layer until the authoritative placement/collision migration.
 */
export interface BuildPose { x:number; y:number; z:number; rot:number }
export interface BuildSocket extends BuildPose { parent:string; accepts:readonly BuildId[]; kind:'edge'|'stack'|'floor'|'extension' }
const WALLS:readonly BuildId[]=['wall','door','window'];
const FOUNDATION:readonly BuildId[]=['foundation'];
const FLOOR:readonly BuildId[]=['roof'];
const qrot=(a:number)=>Math.round(a/(Math.PI/2))*Math.PI/2;
const angle=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export function socketsOf(b:PlacedBuild):BuildSocket[]{
  if(!isPlayerBuilt(b)||hpOf(b)<=0)return [];
  const out:BuildSocket[]=[];
  const rot=qrot(b.rot),c=Math.cos(rot),s=Math.sin(rot);
  const add=(x:number,y:number,z:number,r:number,accepts:readonly BuildId[],kind:BuildSocket['kind'])=>{
    out.push({x:b.x+x*c+z*s,y:b.y+y,z:b.z-x*s+z*c,rot:rot+r,parent:b.uid,accepts,kind});
  };
  if(b.id==='foundation'||b.id==='roof'){
    const top=b.id==='foundation'?.25:.20;
    for(const sign of [-1,1]){
      add(0,top,sign,0,WALLS,'edge');
      add(sign,top,0,Math.PI/2,WALLS,'edge');
      add(0,0,sign*2,0,b.id==='foundation'?FOUNDATION:FLOOR,'extension');
      add(sign*2,0,0,0,b.id==='foundation'?FOUNDATION:FLOOR,'extension');
    }
  }
  if(b.id==='wall'||b.id==='door'){
    add(0,2.2,0,0,WALLS,'stack');
    for(const sign of [-1,1])add(0,2.2,sign,0,FLOOR,'floor');
  }
  // Windows in legacy data are 1.2 m high: not a full-height load-bearing wall.
  return out;
}
/** The intended pointer includes height. A wall at another storey must not win
 * merely because its X/Z happens to match. Deterministic tie-break by parent UID.
 */
export function nearestBuildSocket(builds:readonly PlacedBuild[],id:BuildId,wanted:BuildPose,reach=.85):BuildSocket|null{
  if(![wanted.x,wanted.y,wanted.z,wanted.rot,reach].every(Number.isFinite)||reach<=0)return null;
  let best:BuildSocket|null=null,score=Infinity;
  for(const b of builds){
    if(Math.hypot(b.x-wanted.x,b.y-wanted.y,b.z-wanted.z)>reach+3.5)continue;
    for(const s of socketsOf(b)){
      if(!s.accepts.includes(id))continue;
      const d=Math.hypot(s.x-wanted.x,s.y-wanted.y,s.z-wanted.z);
      if(d>reach)continue;
      const occupied=builds.some(p=>hpOf(p)>0&&Math.hypot(p.x-s.x,p.y-s.y,p.z-s.z)<.12);
      if(occupied)continue;
      const k=d+.05*Math.min(angle(s.rot,wanted.rot),angle(s.rot+Math.PI,wanted.rot));
      if(k<score-1e-9||(Math.abs(k-score)<1e-9&&(!best||s.parent<best.parent))){best=s;score=k;}
    }
  }
  return best;
}
