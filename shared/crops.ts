/**
 * ITEMS I9 — crop and food quality (queue I9: three grades Standard / Good / Excellent driven by farmer rank, season and
 * fertilizer; food buffs scale with grade; no new vitals; no punishment in Family; spoilage only if it existed — it did not).
 *
 * A farm plot still gives its fiber exactly as before (plants.json `farm`), so every recipe and the trade pack keep working.
 * On top of that each harvest brings a small basket of vegetables (a new food item, 🥕) carrying the crop grade `g` 0..2 on a
 * graded stack (graded stacks never merge with plain ones, so the grade can not be lost or forged by stacking).
 *
 * Grade odds come from a score s in 0..1 of the harvester:
 *   s = 0.12 × own K7 farmer rank (0..5) + 0.3 if the plot was fertilized + season (Florida wet +0.1, dry −0.1, other maps 0)
 * A dry season never lowers anything in Family (its malus is 0 there), and a fertilizer is only spent on a growing plot.
 * Fertilizer = 1 charcoal (wood ash) on a growing, unfertilized plot within reach; it lasts until that plot's next harvest.
 * The roll is deterministic (quality.ts jobRoll over the world seed, plot id and harvest count): replays and rooms agree.
 *
 * Eating a graded vegetable: hunger 30 × [1, 1.25, 1.5]; Excellent also heals 10 hp. Nothing else changes.
 */
import type { ItemId } from './data.ts';
import type { FarmPlot, GameEvent, GameState, InvStack } from './types.ts';
import { jobRoll } from './quality.ts';
import { plainTotal, takePlain } from './inventory.ts';
import { seasonFor } from './seasons.ts';

export const CROP_ITEM = 'vegetables' as ItemId;
export const CROP_GRADES = ['standard', 'good', 'excellent'] as const;
export type CropGrade = 0 | 1 | 2;
/** Vegetables per harvest (besides the plot's unchanged fiber). */
export const CROP_QTY = 2;
export const FERTILIZER = 'charcoal' as ItemId;
export const FARM_REACH = 3.5;
export const CROP_HUNGER = 30;
export const CROP_HUNGER_MULT: readonly number[] = [1, 1.25, 1.5];
export const CROP_HP: readonly number[] = [0, 0, 10];

type Plot = FarmPlot;

/** Harvest score of the active member for this plot (0..1). */
export function cropScore(state: GameState, plot: Plot): number {
  const rank = Math.max(0, Math.min(5, Math.floor(Number(state.skills?.[state.player.id]?.farmer ?? 0)) || 0));
  const season = state.mapId === 'florida' ? (seasonFor(state.mapId, state.simTime) === 'wet' ? 0.1 : state.familyMode ? 0 : -0.1) : 0;
  return Math.max(0, Math.min(1, 0.12 * rank + (plot.fert ? 0.3 : 0) + season));
}

/** Odds [Standard, Good, Excellent] for score s; sums to 1, Excellent and Good+Excellent both rise with s. */
export function cropOdds(s: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, s));
  const exc = 0.6 * x * x;
  const good = Math.min(1 - exc, 0.2 + 0.5 * x);
  return [Math.max(0, 1 - good - exc), good, exc];
}

export function rollCrop(odds: readonly number[], u: number): CropGrade {
  if (u < odds[0]!) return 0;
  if (u < odds[0]! + odds[1]!) return 1;
  return 2;
}

/** Add graded crop rows: merges only with a row of the same id and grade that has no uid / durability. */
export function addCrop(inv: InvStack[], g: CropGrade, qty: number): void {
  const row = inv.find((r) => r.id === CROP_ITEM && r.g === g && r.uid === undefined && r.dur === undefined);
  if (row) row.qty += qty;
  else inv.push({ id: CROP_ITEM, qty, g });
}

/** Hook at a farm harvest (after the fiber): rolls the grade, adds the vegetables, clears the fertilizer. */
export function cropHarvest(state: GameState, plot: FarmPlot, events: GameEvent[]): CropGrade {
  const p = plot as Plot;
  const g = rollCrop(cropOdds(cropScore(state, p)), jobRoll(state.seed ?? 0, `crop:${p.id}`, p.hv ?? 0));
  p.hv = (p.hv ?? 0) + 1;
  delete p.fert;
  addCrop(state.inventory, g, CROP_QTY);
  events.push({ type: 'toast', key: `toast.crop_${CROP_GRADES[g]}`, args: { qty: CROP_QTY } });
  return g;
}

export const farmNear = (state: GameState): Plot | undefined => {
  const p = state.player.position;
  let best: Plot | undefined;
  let bd = FARM_REACH;
  for (const f of state.farms as Plot[]) {
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    if (d < bd) (best = f), (bd = d);
  }
  return best;
};
/** The plot a fertilizer would go on now, or why not. */
export function fertTarget(state: GameState): { plot?: Plot; reason?: 'far' | 'ready' | 'done' | 'need' } {
  const plot = farmNear(state);
  if (!plot) return { reason: 'far' };
  if (plot.ready) return { reason: 'ready' };
  if (plot.fert) return { reason: 'done' };
  if (plainTotal(state.inventory, FERTILIZER) < 1) return { reason: 'need' };
  return { plot };
}

export type CropCommand = { type: 'farmFertilize' } | { type: 'eatCrop'; g: number };

export function farmFertilize(state: GameState, events: GameEvent[]): boolean {
  const t = fertTarget(state);
  if (!t.plot) {
    events.push({ type: 'toast', key: t.reason === 'need' ? 'toast.need' : `toast.fert_${t.reason}` });
    return false;
  }
  takePlain(state.inventory, FERTILIZER, 1);
  t.plot.fert = 1;
  events.push({ type: 'toast', key: 'toast.fert_ok' });
  return true;
}

/** Eat one vegetable of grade g (the game's useItem only takes plain rows; it is routed here for vegetables). */
export function eatCrop(state: GameState, g: unknown, events: GameEvent[]): boolean {
  // no grade given (the bag's Eat button): the lowest grade first, the best is kept for later
  const have = state.inventory.filter((r) => r.id === CROP_ITEM && r.uid === undefined && r.qty > 0).map((r) => r.g ?? 0);
  const gr = (g === undefined || g === null ? Math.min(...have, 2) : Math.max(0, Math.min(2, Math.floor(Number(g)) || 0))) as CropGrade;
  const i = state.inventory.findIndex((r) => r.id === CROP_ITEM && (r.g ?? 0) === gr && r.uid === undefined && r.qty > 0);
  if (i < 0) {
    events.push({ type: 'toast', key: 'toast.need' });
    return false;
  }
  const row = state.inventory[i]!;
  row.qty -= 1;
  if (row.qty <= 0) state.inventory.splice(i, 1);
  const v = state.vitals;
  v.hunger = Math.min(100, v.hunger + Math.round(CROP_HUNGER * CROP_HUNGER_MULT[gr]!));
  if (CROP_HP[gr]) v.hp = Math.min(v.maxHp, v.hp + CROP_HP[gr]!);
  events.push({ type: 'toast', key: 'toast.used' });
  return true;
}
