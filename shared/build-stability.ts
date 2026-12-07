import type { PlacedBuild } from './types.ts';
import { hpOf,maxHp,isPlayerBuilt } from './building.ts';
import { socketsOf } from './build-sockets.ts';
import type { BuildMat } from './data.ts';

/** Initial gameplay tuning, not engineering units. A weaker or damaged link
 * limits the entire chain; a second valid support can improve its stability.
 */
const strength:Record<BuildMat,number>={wood:.72,stone:.88,metal:.96};
const loss={edge:.10,stack:.13,floor:.22,extension:.28} as const;
export interface StabilityEntry { uid:string; stability:number; support:string|null }
const threshold=.15;
export const MIN_BLOCK_STABILITY=threshold;
const condition=(b:PlacedBuild)=>Math.max(0,Math.min(1,hpOf(b)/maxHp(b.mat)));
/** Preview only. The caller determines which foundations truly touch terrain.
 * Never treat arbitrary airborne foundations as grounded. Does not modify saves
 * or collapse legacy structures. Deterministic iteration; no cyclic self-support.
 */
export function structuralStability(builds:readonly PlacedBuild[],grounded:ReadonlySet<string>):Map<string,StabilityEntry>{
  const pieces=builds.filter(b=>isPlayerBuilt(b)&&hpOf(b)>0).sort((a,b)=>a.uid.localeCompare(b.uid));
  const out=new Map<string,StabilityEntry>(pieces.map(b=>[b.uid,{uid:b.uid,stability:0,support:null}]));
  const edges=new Map<string,{uid:string;loss:number}[]>();
  for(const parent of pieces){
    const links:{uid:string;loss:number}[]=[];
    for(const s of socketsOf(parent)){
      for(const child of pieces){
        if(child.uid===parent.uid||!s.accepts.includes(child.id)||Math.hypot(child.x-s.x,child.y-s.y,child.z-s.z)>.12)continue;
        const d=child.rot-s.rot;
        if(child.id!=='foundation'&&child.id!=='roof'&&Math.abs(Math.sin(d))>.12)continue;
        links.push({uid:child.uid,loss:loss[s.kind]});
      }
    }
    edges.set(parent.uid,links);
    if(parent.id==='foundation'&&grounded.has(parent.uid))out.set(parent.uid,{uid:parent.uid,stability:condition(parent),support:null});
  }
  const byId=new Map(pieces.map(b=>[b.uid,b]));
  // Each hop loses positive stability. At most N passes; stable ties retain the first deterministic parent.
  for(let pass=0;pass<pieces.length;pass++){
    let changed=false;
    for(const parent of pieces){
      const p=out.get(parent.uid)!;
      if(p.stability<threshold)continue;
      for(const link of edges.get(parent.uid)??[]){
        const child=byId.get(link.uid)!;
        const score=Math.max(0,Math.min(p.stability,condition(child)*strength[child.mat])-link.loss);
        const prev=out.get(child.uid)!;
        if(score>prev.stability+1e-6){out.set(child.uid,{uid:child.uid,stability:score,support:parent.uid});changed=true;}
      }
    }
    if(!changed)break;
  }
  return out;
}
