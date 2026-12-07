import { BUILDABLES, type BuildMat, type ItemId } from './data.ts';
import { buildCost, hpOf, maxHp, isPlayerBuilt, decayRate } from './building.ts';
import { plainTotal, takePlain } from './inventory.ts';
import { can, logChange } from './rights.ts';
import type { GameState, PlacedBuild } from './types.ts';

const ORDER: readonly BuildMat[] = ['wood','stone','metal'];
const PIECES = new Set(['foundation','wall','door','window','roof','stairs','gate']);
export const BUILD_UPGRADE_REACH = 4;
export type UpgradeFailure = 'missing'|'range'|'rights'|'unsupported'|'grade'|'destroyed'|'cost';
export type UpgradeQuote = {ok:true;cost:Partial<Record<ItemId,number>>;hp:number;max:number}|{ok:false;reason:UpgradeFailure};

/** Inspect one real block; no mutation, no special treatment for cosmetic skins. */
export function inspectBlock(b:PlacedBuild, territory:'none'|'paid'|'lapsed'='none') {
  const max=maxHp(b.mat),hp=Math.max(0,Math.min(max,hpOf(b)));
  return {uid:b.uid,material:b.mat,hp,max,condition:hp/max,decayPerDay:decayRate(b.mat,territory),
    nextMaterial:ORDER[ORDER.indexOf(b.mat)+1]??null};
}

/** Quotes only adjacent grades. Preserve damage fraction rather than grant free repairs.
 * Charge all new material inputs, never refund removed material; prevent salvage arbitrage.
 */
export function quoteBlockUpgrade(b:PlacedBuild,to:BuildMat):UpgradeQuote {
  if(!PIECES.has(b.id)||!isPlayerBuilt(b)||b.landmark)return {ok:false,reason:'unsupported'};
  const idx=ORDER.indexOf(b.mat);
  if(idx<0||ORDER.indexOf(to)!==idx+1)return {ok:false,reason:'grade'};
  const current=hpOf(b);
  if(!Number.isFinite(current)||current<=0)return {ok:false,reason:'destroyed'};
  const def=BUILDABLES.find(x=>x.id===b.id);
  if(!def)return {ok:false,reason:'unsupported'};
  const cost=buildCost(def,to),max=maxHp(to);
  return {ok:true,cost,hp:Math.min(1,current/maxHp(b.mat))*max,max};
}

/** Authoritative operation. Caller must use active player context, not client-supplied coordinates.
 * All resource checks precede any mutations; replay of the same grade cannot charge twice.
 */
export function upgradeBlock(state:GameState,uid:string,to:BuildMat):UpgradeQuote {
  const b=state.builds.find(x=>x.uid===uid);
  if(!b)return {ok:false,reason:'missing'};
  const p=state.player.position;
  const dist=Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z);
  if(!Number.isFinite(dist)||dist>BUILD_UPGRADE_REACH)return {ok:false,reason:'range'};
  if(!b.owner||b.owner!==state.activeId||!can(state,state.activeId,'repair',b))return {ok:false,reason:'rights'};
  const q=quoteBlockUpgrade(b,to);
  if(!q.ok)return q;
  const entries=Object.entries(q.cost) as [ItemId,number][];
  if(entries.some(([id,n])=>plainTotal(state.inventory,id)<n))return {ok:false,reason:'cost'};
  for(const [id,n] of entries)if(n>0)takePlain(state.inventory,id,n);
  const from=b.mat;
  b.mat=to;b.hp=q.hp;
  logChange(state,state.activeId,'upgrade',uid,from+' -> '+to);
  return q;
}
