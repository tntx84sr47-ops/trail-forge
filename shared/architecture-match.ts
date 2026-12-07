import { BLUEPRINTS, piecesAt } from './blueprints.ts';
import { hpOf, isPlayerBuilt, maxHp } from './building.ts';
import type { PlacedBuild } from './types.ts';

export interface ArchitectureMatch {
  blueprint: string;
  anchor: { x:number; y:number; z:number; rot:number };
  /** Exactly the existing structural pieces, never replacement entities. */
  members: string[];
  integrity: number;
}
const structural = new Set(['foundation','wall','door','window','roof','stairs','gate','pen']);
const directional = new Set(['wall','door','window','roof','stairs','gate']);
const nearAngle = (a:number,b:number,period:number) =>
  Math.abs(Math.atan2(Math.sin((a-b)*2*Math.PI/period),Math.cos((a-b)*2*Math.PI/period))) < .12;
const sameDirection = (b:PlacedBuild,rot:number) =>
  !directional.has(b.id) || nearAngle(b.rot,rot,b.id==='stairs'||b.id==='roof'?2*Math.PI:Math.PI);

/** Read-only exact footprint recognition. Caller supplies authorized pieces.
 * Match a single floor, allow extra unrelated blocks, reject dead/native pieces,
 * and never grant a station, storage, ownership, armor or collision from a skin.
 */
export function matchArchitecture(
  builds: readonly PlacedBuild[], blueprint:string,
  anchor:{x:number;y:number;z:number;rot:number}, owner:string,
):ArchitectureMatch|null {
  if (!BLUEPRINTS[blueprint] || !owner || !Number.isFinite(anchor.x+anchor.y+anchor.z+anchor.rot)) return null;
  const rot=Math.round(anchor.rot/(Math.PI/2))*Math.PI/2;
  const required=piecesAt(blueprint,anchor.x,anchor.z,rot);
  if (!required.some(p=>structural.has(p.id))) return null;
  const selected=new Set<string>();
  let total=0;
  for(const p of required){
    const b=builds.find(b=>!selected.has(b.uid)&&isPlayerBuilt(b)&&b.owner===owner&&
      b.id===p.id&&hpOf(b)>0&&Math.abs(b.y-anchor.y)<=.65&&
      Math.hypot(b.x-p.x,b.z-p.z)<=.15&&sameDirection(b,p.rot));
    if(!b)return null;
    selected.add(b.uid);
    total+=Math.max(0,Math.min(1,hpOf(b)/maxHp(b.mat)));
  }
  return {blueprint,anchor:{...anchor,rot},members:[...selected],integrity:total/required.length};
}
