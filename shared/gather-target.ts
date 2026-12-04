/** Shared gather target selection: identical priority, reach and tool rules for preview and action. */
import {TOOL_FOR,type ItemId,type ResourceKind} from './data.ts';
import {BALANCE} from './balance.ts';
import type {ResourceNode} from './types.ts';
export function gatherToolFits(kind:ResourceKind,tool:ItemId|null|undefined):boolean{
 return !!tool&&(kind==='carcass'?tool==='axe'||tool==='pick':TOOL_FOR[kind]===tool);
}
export function selectGatherTarget(nodes:readonly ResourceNode[],p:{x:number;z:number},tool:ItemId|null|undefined):ResourceNode|null{
 let best:ResourceNode|null=null,score=Infinity;
 for(const n of nodes){
  if(n.hp<=0||!gatherToolFits(n.kind,tool))continue;
  const d=Math.hypot(n.x-p.x,n.z-p.z);
  if(!Number.isFinite(d)||d>BALANCE.gather.maxRange)continue;
  const priority=n.kind==='carcass'?-1:n.kind==='stone'?0:n.kind==='scrap'?2:1;
  const v=priority*100+d;if(v<score){best=n;score=v;}
 }
 return best;
}
