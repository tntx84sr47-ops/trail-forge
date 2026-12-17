/**
 * GFX-43a (ITEMS/GFX): one draw budget for the ITEMS decor layers. Each layer used to hide on its own at ≥ 145 draw calls
 * (back at ≤ 125 after 3 s, the GFX-7 rule), so under pressure all of them vanished in the same frame and came back in the
 * same frame: a flicker, and the layers the family needs to read went along with the least useful ones. Now one shared
 * budget sheds them one at a time, least useful first (DECOR_PRIORITY, last entry first), every DECOR_STEP seconds while
 * the frame is still over DECOR_HIGH, and lets them back one per DECOR_BACK second once the frame has stayed under DECOR_LOW
 * for DECOR_HOLD seconds. The layers' own draws are part of the count, so shedding stops as soon as it has made room.
 * Pure (no three), one instance per page (`decorAllow`). QA: ?decorhigh=N moves both thresholds (N and N − 20), so an
 * e2e can make a light scene "heavy" (or setHigh(N) on a running page); window.__tfDecorBudget shows the level.
 */

/** Most needed first: what tells the family something about their own things, then the market dressing. */
export const DECOR_PRIORITY = [
  'station-broken', // GFX-42b a broken bench: crafting is blocked
  'crate-lock', // GFX-40 who can open a crate
  'stall-till', // GFX-41 money waiting in my stall
  'freight-wait', // GFX-32 my goods waiting for the cart
  'order-board', // GFX-33 my posted orders
  'home-rack', // GFX-37 my tools at home
  'gear-stand', // GFX-38 my spare armour
  'crate-full', // GFX-39 a full crate
  'repair-fresh', // GFX-42c a fresh repair
  'work-yard', // GFX-25 workshop inputs / outputs
  'store-goods', // GFX-7 goods by the stores
  'hub-stall', // GFX-26 trade hub stalls
  'hub-crates', // GFX-28 trade hub crates
  'hub-wanted', // GFX-30 trade hub wanted board
  'hub-rack', // GFX-27 trade hub tool rack
  'shop-awning', // GFX-31 stall awnings
  'price-slate', // GFX-34 price slates
] as const;
export type DecorLayer = (typeof DECOR_PRIORITY)[number];

export const DECOR_HIGH = 145;
export const DECOR_LOW = 125;
/** Seconds between two sheds while still over the top. */
export const DECOR_STEP = 0.5;
/** Seconds the frame must stay under DECOR_LOW before layers come back, and seconds between two returns. */
export const DECOR_HOLD = 3;
export const DECOR_BACK = 1;

export class DecorBudget {
  /** How many layers (from the top of DECOR_PRIORITY) may draw. */
  level: number = DECOR_PRIORITY.length;
  private high: number;
  private low: number;
  private nextShed = 0;
  private calmSince = -1;
  private lastBack = -Infinity;
  private lastTick = -Infinity;

  constructor(high = DECOR_HIGH) {
    this.high = high;
    this.low = high - (DECOR_HIGH - DECOR_LOW);
  }

  /** QA / e2e: move both thresholds (as ?decorhigh=N) on a running page. */
  setHigh(high: number): void {
    this.high = high;
    this.low = high - (DECOR_HIGH - DECOR_LOW);
  }

  /** Once a frame (extra calls within 4 ms are the same frame and ignored). `calls` = draw calls of the previous frame. */
  tick(calls: number, now: number): void {
    if (now - this.lastTick < 0.004) return;
    this.lastTick = now;
    if (calls >= this.high) {
      this.calmSince = -1;
      if (now >= this.nextShed && this.level > 0) {
        this.level--;
        this.nextShed = now + DECOR_STEP;
      }
      return;
    }
    if (calls > this.low) {
      this.calmSince = -1;
      return;
    }
    if (this.calmSince < 0) this.calmSince = now;
    if (this.level < DECOR_PRIORITY.length && now - this.calmSince >= DECOR_HOLD && now - this.lastBack >= DECOR_BACK) {
      this.level++;
      this.lastBack = now;
    }
  }

  allows(layer: DecorLayer): boolean {
    return DECOR_PRIORITY.indexOf(layer) < this.level;
  }

  /** The layers shed now, least useful first (QA). */
  shed(): DecorLayer[] {
    return DECOR_PRIORITY.slice(this.level).reverse();
  }
}

export function decorHigh(search = typeof location === 'undefined' ? '' : location.search): number {
  const n = Number(new URLSearchParams(search).get('decorhigh'));
  return Number.isFinite(n) && n > 20 ? n : DECOR_HIGH;
}

let shared: DecorBudget | null = null;
/** The page's budget: ticks it with this frame's count and says whether `layer` may draw. */
export function decorAllow(layer: DecorLayer, calls: number, now: number): boolean {
  if (!shared) {
    shared = new DecorBudget(decorHigh());
    (globalThis as { __tfDecorBudget?: DecorBudget }).__tfDecorBudget = shared;
  }
  shared.tick(calls, now);
  return shared.allows(layer);
}
