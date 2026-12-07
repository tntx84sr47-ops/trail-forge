import { structuralStability, MIN_BLOCK_STABILITY } from './build-stability.ts';
import { hpOf, maxHp } from './building.ts';
import { socketsOf } from './build-sockets.ts';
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
/** Multi-support preview. Each structural piece transfers its own
 * weight and descendant weight to valid stronger supports in proportion to capacity. Additional furniture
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
  // Only strictly stronger, socket-connected supports participate. This forms
  // a DAG even for horizontal cycles and conserves load at every split.
  const parents=new Map<string,Set<string>>();
  const cells=new Map<string,PlacedBuild[]>();
  const key=(x:number,y:number,z:number)=>[Math.floor(x*4),Math.floor(y*4),Math.floor(z*4)].join(':');
  for(const uid of out.keys()){
    const b=byId.get(uid)!;
    const k=key(b.x,b.y,b.z),bucket=cells.get(k)??[];
    bucket.push(b);cells.set(k,bucket);
  }
  for(const uid of out.keys()){
    const p=byId.get(uid)!,ps=stability.get(uid)!.stability;
    if(ps<MIN_BLOCK_STABILITY)continue;
    for(const s of socketsOf(p)){
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
        const k=[Math.floor(s.x*4)+x,Math.floor(s.y*4)+y,Math.floor(s.z*4)+z].join(':');
        for(const b of cells.get(k)??[]){
          if(b.uid===uid||!s.accepts.includes(b.id)||Math.hypot(b.x-s.x,b.y-s.y,b.z-s.z)>.12)continue;
          if(b.id!=='foundation'&&b.id!=='roof'&&Math.abs(Math.sin(b.rot-s.rot))>.12)continue;
          const bs=stability.get(b.uid)!.stability;
          if(bs<MIN_BLOCK_STABILITY||ps<=bs+1e-6||(b.id==='foundation'&&grounded.has(b.uid)))continue;
          const set=parents.get(b.uid)??new Set<string>();set.add(uid);parents.set(b.uid,set);
        }
      }
    }
  }
  const ordered=[...out.keys()].sort((a,b)=>stability.get(a)!.stability-stability.get(b)!.stability||a.localeCompare(b));
  for(const uid of ordered){
    const entry=out.get(uid)!;
    const valid=[...(parents.get(uid)??[])].sort().map(id=>out.get(id)!).filter(p=>p.capacity>0);
    const sum=valid.reduce((n,p)=>n+p.capacity,0);
    if(sum>0)for(const p of valid)p.load+=entry.load*p.capacity/sum;
  }
  for(const entry of out.values()){
    entry.utilization=entry.capacity>0?entry.load/entry.capacity:Infinity;
    entry.overloaded=entry.utilization>1;
  }
  return out;
}
