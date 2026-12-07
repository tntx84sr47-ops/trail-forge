/**
 * WQ3 H2b — your horse learns by doing. Three skills, 0..1 each, with diminishing gains (every step is a share of what
 * is left to learn, so the last bits come slowly):
 * - speed: from distance ridden (galloping counts more);
 * - stamina: from distance ridden; raises the horse's stamina pool (horse-aa reads h.maxStamina);
 * - calm: from days of good care (fed, watered, groomed, rested); a calm horse tires and gets dirty more slowly.
 * Foals do not train yet, young horses learn a little faster, seniors at half pace. Breed sets the base (data/horses.json
 * speed / stamina). Speed is applied through `horseTrainSpeedMul` (needs one factor in the ride speed line, requested from
 * GROK:horseAa). Numbers are balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { DAY_SEC } from '../building.ts';
import { ARCHETYPES, horseAgeYears, horseIdentity, horseLife, horseStage, type HorseStage, type TrainRec } from './horse-life.ts';
import { hoofStaminaK } from './horse-care.ts';

export type { TrainRec };
export type HorseSkill = 'speed' | 'stamina' | 'calm';

export const TRAIN = {
  /** Share of what is left, per km ridden (galloping × gallopK). */
  speedPerKm: 0.05,
  staminaPerKm: 0.06,
  gallopK: 1.6,
  /** Share of what is left, per game day of good care (every need ≥ careOk). */
  calmPerDay: 0.08,
  careOk: 65,
  ageK: { foal: 0, young: 1.2, adult: 1, senior: 0.5 } as Record<HorseStage, number>,
  /** Full speed skill = +12 % ride speed; full stamina = +35 % stamina pool. */
  speedBonus: 0.12,
  staminaBonus: 0.35,
  /** Full calm: care runs down this much slower. */
  calmCare: 0.3,
  baseStamina: 100,
  steps: [0.25, 0.5, 0.75] as const,
} as const;

export function trainMap(state: GameState): Record<string, TrainRec> {
  return (horseLife(state).train ??= {});
}

export function horseTrain(state: GameState, h: HorseState): TrainRec {
  return state.horseLife?.train?.[h.id] ?? { speed: 0, stamina: 0, calm: 0, km: 0 };
}

/** Ride speed factor of the ridden horse from its breed and speed skill (1 when on foot). */
export function horseTrainSpeedMul(state: GameState): number {
  if (!state.player.mounted) return 1;
  const h = state.horses?.find((q) => q.mounted && q.tamed);
  if (!h || !state.horseLife?.ids[h.id]) return 1;
  const id = state.horseLife.ids[h.id]!;
  return ARCHETYPES[id.arch].speed * (1 + TRAIN.speedBonus * horseTrain(state, h).speed);
}

/** Stamina pool of a horse from its breed and stamina skill. */
export function horseStaminaMax(state: GameState, h: HorseState): number {
  const id = horseIdentity(state, h);
  // H6a: worn hooves shrink the pool until the farrier has been
  return Math.round(TRAIN.baseStamina * ARCHETYPES[id.arch].stamina * (1 + TRAIN.staminaBonus * horseTrain(state, h).stamina) * hoofStaminaK(state, h.id));
}

/** Care decay factor of a horse (calm horses keep better). */
export function horseCalmCareK(state: GameState, h: HorseState): number {
  return 1 - TRAIN.calmCare * horseTrain(state, h).calm;
}

const last = new WeakMap<HorseState, { x: number; z: number }>();

function grow(state: GameState, h: HorseState, skill: HorseSkill, share: number, events: GameEvent[]): void {
  if (share <= 0) return;
  const r = (trainMap(state)[h.id] ??= { speed: 0, stamina: 0, calm: 0, km: 0 });
  const before = r[skill];
  r[skill] = Math.min(1, before + (1 - before) * Math.min(1, share));
  if (horseIdentity(state, h).owner !== state.activeId) return;
  for (const s of TRAIN.steps) if (before < s && r[skill] >= s) events.push({ type: 'toast', key: `toast.horse_train_${skill}`, args: { n: Math.round(s * 100) } });
}

/** Per tick (host): owned horses learn from riding and from good care; their stamina pool follows the skill. */
export function tickHorseTrain(state: GameState, dt: number, events: GameEvent[]): void {
  if (!state.horses?.length || dt <= 0) return;
  for (const h of state.horses) {
    const prev = last.get(h);
    last.set(h, { x: h.x, z: h.z });
    if (!h.tamed) continue;
    const id = horseIdentity(state, h);
    if (!id.owner) continue;
    const ageK = TRAIN.ageK[horseStage(horseAgeYears(state, id))];
    if (h.mounted && prev) {
      const d = Math.hypot(h.x - prev.x, h.z - prev.z);
      if (d > 0.01 && d < 40 * dt + 1) {
        // a real step (not a teleport / whistle)
        const km = d / 1000;
        trainMap(state)[h.id] ??= { speed: 0, stamina: 0, calm: 0, km: 0 };
        trainMap(state)[h.id]!.km += km;
        const gallop = state.player.sprinting || (h.dashT ?? 0) > 0 ? TRAIN.gallopK : 1;
        grow(state, h, 'speed', TRAIN.speedPerKm * km * gallop * ageK, events);
        grow(state, h, 'stamina', TRAIN.staminaPerKm * km * ageK, events);
      }
    }
    const c = id.care;
    const food = ((h.hunger ?? 100) / Math.max(1, h.maxHunger ?? 100)) * 100;
    if (Math.min(food, c.water, c.groom, c.rest) >= TRAIN.careOk) grow(state, h, 'calm', TRAIN.calmPerDay * (dt / DAY_SEC) * ageK, events);
    const max = horseStaminaMax(state, h);
    if (h.maxStamina !== max) {
      h.maxStamina = max;
      if ((h.stamina ?? 0) > max) h.stamina = max;
    }
  }
}
