/** PROGRESSION-2 candidate: convex XP cost + concave power. No gameplay level ceiling.
 * BigInt is local math only; state remains JSON numbers. Numeric guard is not a game cap.
 */
const MAX=Number.MAX_SAFE_INTEGER;
const MAX_BIG=BigInt(MAX);
export function validLevel(n:number):number{return Number.isSafeInteger(n)&&n>=1?n:1;}
function safeXp(n:number):number{return Number.isFinite(n)&&n>=0?Math.min(MAX,Math.floor(n)):0;}
export function legacyRequiredXp(level:number):number{return level===1?40:36+18*level;}
function costBig(level:number):bigint{
 const n=BigInt(validLevel(level));
 return n===1n?40n:36n+18n*n+(n-2n)*(n-1n)/2n;
}
function prefixBig(level:number):bigint{
 const n=BigInt(validLevel(level));
 return n<=1n?0n:40n+9n*(n-2n)*(n+5n)+(n-2n)*(n-1n)*(n-3n)/6n;
}
export function requiredXp(level:number):number{return Number(costBig(level)>MAX_BIG?MAX_BIG:costBig(level));}
export function xpAtLevel(level:number):number{
 const n=prefixBig(level);return n>MAX_BIG?Infinity:Number(n);
}
export function advanceExperience(level:number,xp:number,award:number){
 const current=validLevel(level),progress=safeXp(xp),gain=safeXp(award);
 const sum=prefixBig(current)+BigInt(progress)+BigInt(gain);
 const total=sum>MAX_BIG?MAX_BIG:sum;
 let lo=1,hi=2;
 while(prefixBig(hi)<=total)hi*=2;
 while(hi-lo>1){const mid=lo+Math.floor((hi-lo)/2);if(prefixBig(mid)<=total)lo=mid;else hi=mid;}
 return {level:lo,xp:Number(total-prefixBig(lo)),xpToNext:requiredXp(lo)};
}
/** Keep level and fraction of next level for known legacy curve saves. Unknown thresholds never mint XP. */
export function normalizeExperience(v:{level:number;xp:number;xpToNext:number}){
 const l=validLevel(v.level),next=requiredXp(l),old=legacyRequiredXp(l);
 let xp=safeXp(v.xp);
 if(Number.isSafeInteger(old)&&old>0&&v.xpToNext===old&&next!==old&&xp<old){
  xp=Number(BigInt(xp)*BigInt(next)/BigInt(old));
 }
 Object.assign(v,advanceExperience(l,xp,0));
}
export function mastery(level:number,k:number):number{
 const x=validLevel(level)-1;
 return Number.isFinite(k)&&k>0?x/(x+k):0;
}
export function levelPower(level:number){
 const m26=mastery(level,26),m45=mastery(level,45),m55=mastery(level,55);
 return {maxHp:100+550*m26,maxStamina:100+400*m26,maxLp:100+400*m26,
  regenMul:1+1.4*m45,decayMul:1-.65*m45,bagSlots:16+Math.floor(32*m45),
  gatherBonus:2*m45,gatherSpeed:1+2*m45,gatherYield:1+m55,
  animalDamage:1+m45,breathSec:20+40*m45,
  // Proposed arena PvP level-only factors; NOT wired into existing combat.
  pvpHp:1+.8*m45,pvpDamage:1+.5*m45};
}

// ==== ITEMS lane integration (B2). Everything above is the exact PROGRESSION-2-CURVES model (b9f0df4), unchanged. ====
import type { GameEvent, GameState } from './types.ts';
import { skillPointsFree } from './skills.ts';

type Vit = { level: number; xp: number; xpToNext: number; maxHp: number; maxStamina: number; hp: number; stamina: number; maxBreath?: number };
type Labor = { points: number; max: number };

/** Two decimals for display deltas ("+0.46 max HP" after level 150, "+10" early). */
const r2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Set maxima from levelPower. Current HP/stamina/LP keep their value plus whatever the maximum grew by
 * (no free full heal, no refill abuse), and are clamped to the new maximum.
 */
export function syncLevelStats(v: Vit, labor: Labor, fromLevel = v.level): void {
  const a = levelPower(fromLevel);
  const b = levelPower(v.level);
  const grow = (cur: number, d: number, max: number) => Math.max(0, Math.min(max, cur + Math.max(0, d)));
  v.maxHp = b.maxHp;
  v.maxStamina = b.maxStamina;
  v.hp = grow(v.hp, b.maxHp - a.maxHp, b.maxHp);
  v.stamina = grow(v.stamina, b.maxStamina - a.maxStamina, b.maxStamina);
  labor.max = b.maxLp;
  labor.points = grow(labor.points, b.maxLp - a.maxLp, b.maxLp);
}

/** Award character XP (no level ceiling). One toast per award with the actual deltas, however many levels it crossed. */
export function gainXpP2(state: GameState, amount: number, events: GameEvent[]): void {
  const v = state.vitals as unknown as Vit;
  const before = v.level;
  const r = advanceExperience(v.level, v.xp, amount);
  v.level = r.level;
  v.xp = r.xp;
  v.xpToNext = r.xpToNext;
  if (r.level <= before) return;
  syncLevelStats(v, state.labor, before);
  const a = levelPower(before);
  const b = levelPower(r.level);
  events.push({
    type: 'toast',
    key: 'toast.level_up',
    args: { level: r.level, hp: r2(b.maxHp - a.maxHp), sta: r2(b.maxStamina - a.maxStamina), lp: r2(b.maxLp - a.maxLp), slots: b.bagSlots - a.bagSlots, pt: skillPointsFree(state, state.player.id) > 0 ? 1 : 0 },
  });
}

/** Saves and room snapshots: normalize every member (active + offline slices). Idempotent; never mints XP. */
export function normalizeAllExperience(state: GameState): void {
  const all: { vitals: GameState['vitals']; labor: GameState['labor'] }[] = [state, ...Object.values(state.slices ?? {})];
  for (const m of all) {
    if (!m?.vitals) continue;
    const v = m.vitals as unknown as Vit;
    normalizeExperience(v);
    const p = levelPower(v.level);
    v.maxHp = p.maxHp;
    v.maxStamina = p.maxStamina;
    v.hp = Math.min(v.hp, p.maxHp);
    v.stamina = Math.min(v.stamina, p.maxStamina);
    if (m.labor) {
      m.labor.max = p.maxLp;
      m.labor.points = Math.min(m.labor.points, p.maxLp);
    }
  }
}
