/**
 * GX-BUDGET: phone draw/FPS ladder for FLOW…LIFE layers (pure, no three.js).
 * Cap 146 draws (DrawGovernor trip). Shed GX by priority — never sun shadows.
 * Off on Low / soft / ?budget=0.
 */

export const PHONE_DRAW_CAP = 146;
/** Start shedding before the hard trip so shadows never get the knife. */
export const PHONE_DRAW_SOFT = 138;
/** Restore a layer when under this for a while. */
export const PHONE_DRAW_RESTORE = 125;
/** FPS soft floor on High (device target ~45–55; shed below this). */
export const PHONE_FPS_SOFT = 42;
export const PHONE_FPS_RESTORE = 50;

export type BudgetLayerId =
  | 'life'
  | 'night-flies'
  | 'atmo'
  | 'landwet'
  | 'flow-rapids'
  | 'flow-mirror'
  | 'wet'
  | 'fauna-thin'
  | 'decor-thin'
  | 'quality-medium';

/** Shed first → last. Draw-cost first; never sun shadows. */
export const BUDGET_LAYERS: readonly {
  id: BudgetLayerId;
  /** Steady main-pass draws this layer typically adds. */
  draws: number;
  note: string;
}[] = [
  { id: 'life', draws: 3, note: 'flock + insects + fauna' },
  { id: 'night-flies', draws: 1, note: 'fireflies Points (stars stay)' },
  { id: 'atmo', draws: 1, note: 'rain splash sheet' },
  { id: 'landwet', draws: 1, note: 'rapid mist billows' },
  { id: 'flow-rapids', draws: 3, note: 'rapid sheet / spray / splash' },
  { id: 'flow-mirror', draws: 2, note: 'FLOW3 aux mirror (not sun shadows)' },
  { id: 'wet', draws: 0, note: 'tent/cloth wet ALU' },
  { id: 'fauna-thin', draws: 8, note: 'fauna.pressure=3 (LOD thin, not shadow off)' },
  { id: 'decor-thin', draws: 12, note: 'hide undergrowth + reeds (+ sky cloud billboards)' },
  { id: 'quality-medium', draws: 20, note: 'step High→Medium (last resort)' },
] as const;

export const BUDGET_MAX_LEVEL = BUDGET_LAYERS.length;

export function budgetEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]budget=0(?:&|$)/.test(search);
}

/** Layers that should be forced off at this shed level (0 = none). */
export function layersOffAt(level: number): ReadonlySet<BudgetLayerId> {
  const n = Math.max(0, Math.min(BUDGET_MAX_LEVEL, Math.floor(level)));
  return new Set(BUDGET_LAYERS.slice(0, n).map((l) => l.id));
}

export function shouldShed(calls: number, fps: number | null, level: number): boolean {
  if (level >= BUDGET_MAX_LEVEL) return false;
  if (calls > PHONE_DRAW_CAP) return true;
  if (calls > PHONE_DRAW_SOFT) return true;
  if (fps != null && fps > 0 && fps < PHONE_FPS_SOFT) return true;
  return false;
}

export function shouldRestore(calls: number, fps: number | null, level: number): boolean {
  if (level <= 0) return false;
  if (calls > PHONE_DRAW_RESTORE) return false;
  if (fps != null && fps > 0 && fps < PHONE_FPS_RESTORE) return false;
  return true;
}

/** Sun shadows stay on while the GX budget owns the frame. */
export function protectSunShadows(budgetOn: boolean): boolean {
  return budgetOn;
}
