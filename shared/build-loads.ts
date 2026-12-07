import { structuralStability, MIN_BLOCK_STABILITY } from './build-stability.ts';
import { hpOf, maxHp } from './building.ts';
import type { PlacedBuild } from './types.ts';
import type { BuildMat, BuildId } from './data.ts';

/** Gameplay load units, not real-world engineering values. */
const mass:Record<BuildMat,number>={wood:1,stone:2.4,metal:2};
const capacity:Record<BuildMat,number>={wood:12,stone:30,metal:48};
const weight:Partial<Record<BuildId,number>>={foundation:2,wall:1,door:.7,window:.6,roof:1.3,stairs:1.2,gate:1.5};
export interface BlockLoad {
  uid:string;
  load:number;
  capacity:number;
  utilization:number;
  overloaded:boolean;
  supported:boolean;
}
/** Conservative single-path preview. Each structural piece transfers its own
 * weight and all descendant weight to the selected support. Additional furniture
 * and player loads are supplied explicitly by the authoritative caller.
 * This must not be used to collapse legacy buildings without migration.
 */
export function structuralLoads(
  builds:readonly PlacedBuild[],
  grounded:ReadonlySet<string>,
  extra:ReadonlyMap<string,number>=new Map(),
):Map<string,BlockLoad>{
  const stability=structuralStability(builds,grounded);
  const byId=new Map(builds.map(b=>[b.uid,b]));
  const out=new Map<string,BlockLoad>();
  for(const [uid,s] of stability){
    const b=byId.get(uid)!;
    const w=weight[b.id];
    if(w===undefined)continue;
    const hp=Math.max(0,Math.min(1,hpOf(b)/maxHp(b.mat)));
    const cap=capacity[b.mat]*hp*(b.id==='foundation'?2:1);
    const e=extra.get(uid)??0;
    const load=w*mass[b.mat]+(Number.isFinite(e)?Math.max(0,e):0);
    out.set(uid,{uid,load,capacity:cap,utilization:0,overloaded:false,supported:s.stability>=MIN_BLOCK_STABILITY});
  }
  // Every selected parent has strictly greater stability than its child.
  // Descending loads from weak to strong therefore require only one pass.
  const ordered=[...out.keys()].sort((a,b)=>stability.get(a)!.stability-stability.get(b)!.stability||a.localeCompare(b));
  for(const uid of ordered){
    const entry=out.get(uid)!;
    const parent=stability.get(uid)!.support;
    const p=parent?out.get(parent):undefined;
    if(p)p.load+=entry.load;
  }
  for(const entry of out.values()){
    entry.utilization=entry.capacity>0?entry.load/entry.capacity:Infinity;
    entry.overloaded=entry.utilization>1;
  }
  return out;
}
