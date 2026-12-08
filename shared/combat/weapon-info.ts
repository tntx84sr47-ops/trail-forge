/**
 * LEAD P0-3 — weapon identity (pure; for the HUD chip and, later, the ITEMS tooltips).
 * One answer to "what does my equipped thing do in a fight": ranged tools from data/ranged.json (calm or damage per hit,
 * reach of the aim dot, launch speed, reload, draw); in Hardcore any held tool also swings in melee (create-game
 * playerMeleeDamage values, mirrored here and checked against the source by a test; reach and pace from the tool's role, weapon-roles.ts).
 */
import { RANGED } from './ranged.ts';
import { meleeRoleOf } from './weapon-roles.ts';
import { maxReach } from './ballistics.ts';

/** create-game.ts playerMeleeDamage, by tool (others: 6, bare hands). */
export const MELEE_TOOL: Readonly<Record<string, number>> = { axe: 18, pick: 18, hammer: 14, sickle: 10, lasso: 8, sling: 8 };
export const MELEE_BARE = 6;
/** The aim dot's reach (create-game shotFrom: first hit on the camera ray, else 35 m). */
export const AIM_REACH = 35;

export interface WeaponInfo {
  kind: 'ranged' | 'melee';
  /** Calm (gentle worlds) or damage (Hardcore) per hit. */
  hit: number;
  /** Reach in metres. */
  reach: number;
  /** Seconds between uses. */
  pace: number;
  /** Seconds the Aim is held before Fire (ranged). */
  draw: number;
  /** Launch speed m/s (ranged; 0 = none). */
  speed: number;
}

/** What the held tool does in a fight; null = nothing (gentle worlds without a ranged tool). */
export function weaponInfo(tool: string | null | undefined, hardcore: boolean, gradeMul = 1): WeaponInfo | null {
  const r = tool ? RANGED[tool] : undefined;
  // CQ3: the held weapon's grade (gear-grade.ts heldGradeMul) scales melee, sling and bow hits — shown here too
  const graded = (v: number) => Math.round(v * gradeMul);
  if (r) {
    if (tool === 'crossbow' && !hardcore) return null; // RANGED-1: the bow (blunt arrows) works in every mode; the crossbow is Hardcore
    const hit = tool === 'sling' || tool === 'bow' ? graded(r.hit) : r.hit;
    return { kind: 'ranged', hit, reach: tool === 'lasso' ? 5 : Math.min(AIM_REACH, maxReach(tool!, r.speed)), pace: r.reload, draw: r.draw, speed: r.speed }; // C-B3: a thrown net falls short of the 35 m dot
  }
  if (!hardcore) return null;
  // CQ3-3: the tool's role sets reach, pace and the per-hit factor (weapon-roles.ts)
  const role = meleeRoleOf(tool);
  return { kind: 'melee', hit: graded(((tool && MELEE_TOOL[tool]) || MELEE_BARE) * role.mul), reach: role.reach, pace: role.pace, draw: 0, speed: 0 };
}

/** One RU / EN line for the HUD chip: "Духовая трубка · успокоение 30 · 35 м · 26 м/с · перезарядка 1,2 с". */
export function weaponLine(name: string, w: WeaponInfo, ru: boolean, hardcore: boolean): string {
  const n = (v: number) => (ru ? String(v).replace('.', ',') : String(v));
  const hitWord = hardcore ? (ru ? 'урон' : 'damage') : ru ? 'успокоение' : 'calm';
  const parts = [name, `${hitWord} ${w.hit}`, `${n(w.reach)} ${ru ? 'м' : 'm'}`];
  if (w.speed > 0) parts.push(`${w.speed} ${ru ? 'м/с' : 'm/s'}`);
  if (w.draw > 0) parts.push(`${ru ? 'натяжение' : 'draw'} ${n(w.draw)} ${ru ? 'с' : 's'}`);
  parts.push(`${w.kind === 'melee' ? (ru ? 'темп' : 'pace') : ru ? 'перезарядка' : 'reload'} ${n(w.pace)} ${ru ? 'с' : 's'}`);
  return parts.join(' · ');
}

/** LEAD P0-3: the first-fight controls hint (RU / EN). Family / Classic: how to calm; Hardcore: Strike, Fire, dodge. */
export function firstFightHint(ru: boolean, isGentle: boolean): string {
  if (isGentle)
    return ru
      ? 'Существо рядом: возьми духовую трубку или сеть, наведи прицел (красный — попадёшь, жёлтый — уже действует) и жми «Огонь» — так его успокаивают'
      : 'A creature is near: take the blowpipe or the net, aim until the ring turns red (amber = already working) and tap Fire — that calms it';
  return ru
    ? 'Бой: «Удар» — вплотную, «Огонь» — выстрел, когда прицел красный. Круг на земле — отойди в сторону!'
    : 'Fight: Strike up close, Fire when the ring is red. A circle on the ground — step out of it!';
}
