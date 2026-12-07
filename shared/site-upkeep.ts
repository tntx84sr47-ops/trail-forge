/**
 * ITEMS I-E7 — workshop tool upkeep (QA «food/water/rest/tool upkeep» for production crews; this is the tool part).
 *
 * Every village workshop (shared/production.ts site `<kind>:<village>`) keeps its tools in a condition 0–100 (absent = 100,
 * so old saves start with fresh tools). Work wears them: SITE_LIFE work-seconds of finished units take a site from 100 to
 * 0. Tools above SHARP (60 %) work at full speed; below it the crew slows down linearly — never stops — to SPEED_FLOOR at 0,
 * so a forgotten workshop in an offline family world still produces at half speed (no mandatory grind, nothing breaks).
 * Any member standing at the workshop repairs it to 100 with wood + scrap, proportional to the wear (siteRepair command
 * in production.ts). Numbers are balancing proposals.
 * Pure helpers over `market.prod.wear` (site → condition); no imports from production.ts (it imports these).
 */
export const SITE_LIFE = 4 * 3600;
export const SPEED_FLOOR = 0.5;
/** Condition at and above which the tools work at full speed. */
export const SHARP = 60;
/** Materials for a full repair (0 → 100); a partial repair costs the worn share, rounded up. */
export const SITE_REPAIR_FULL: Readonly<Record<string, number>> = { wood: 4, scrap: 2 };

export interface WearStore {
  wear?: Record<string, number>;
}

export const siteCond = (p: WearStore | undefined, site: string): number => {
  const c = p?.wear?.[site];
  return typeof c === 'number' && Number.isFinite(c) ? Math.max(0, Math.min(100, c)) : 100;
};

/** × on the crew's work speed at this condition (1 from SHARP up, linear down to SPEED_FLOOR at 0). */
export const siteSpeedMul = (cond: number): number => {
  const c = Math.max(0, Math.min(100, cond));
  return c >= SHARP ? 1 : SPEED_FLOOR + (1 - SPEED_FLOOR) * (c / SHARP);
};

/** Wear the site by `workSec` seconds of finished work. */
export function wearSite(p: WearStore, site: string, workSec: number): void {
  if (!(workSec > 0)) return;
  const next = siteCond(p, site) - (workSec / SITE_LIFE) * 100;
  (p.wear ??= {})[site] = Math.max(0, Math.round(next * 100) / 100);
}

/** What a repair to 100 costs now (empty when there is nothing to repair). */
export function siteRepairCost(p: WearStore | undefined, site: string): Record<string, number> {
  const missing = 100 - siteCond(p, site);
  if (missing < 1) return {};
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(SITE_REPAIR_FULL)) out[k] = Math.max(1, Math.ceil((n * missing) / 100));
  return out;
}

// ==== I-E8: fed crews ====
/**
 * Crews are villagers: they already eat from the village food stock (villages/sim.ts, WORLD). A village with no food left
 * works its workshops slower (×HUNGRY_MUL) — never stops. Players fix it by selling the village food at its market.
 * Read-only on `stock.food`: nothing new is stored and no food is counted twice.
 */
export const HUNGRY_MUL = 0.75;
/** Fed = at least one unit of food in stock (a fractional trickle from the fields is not a meal). */
export const crewFed = (v: { stock?: { food?: number } } | undefined): boolean => !v || (v.stock?.food ?? 0) >= 1;
export const fedMul = (v: { stock?: { food?: number } } | undefined): number => (crewFed(v) ? 1 : HUNGRY_MUL);

// ==== I-E10: the village smith repairs for coins ====
/**
 * A member without wood + scrap can pay the village smith instead: the same repair to 100, priced at the materials' value
 * × SMITH_FEE (whole coins, at least 1), paid into the village treasury (`stock.coins`, like workshop wages). Materials
 * stay the cheaper path; coins are the convenient one. Numbers are balancing proposals.
 */
export const SMITH_FEE = 1.5;
export function smithRepairCoins(cost: Record<string, number>, priceOf: (id: string) => number): number {
  let v = 0;
  for (const [k, n] of Object.entries(cost)) v += Math.max(0, priceOf(k)) * n;
  return v > 0 ? Math.max(1, Math.ceil(v * SMITH_FEE)) : 0;
}
