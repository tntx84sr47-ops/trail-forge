/**
 * G1/G163 quality: one place for what each tier costs and for the governors that move between tiers.
 * - `profileFor` turns (tier, software, battery saver) into the knobs the renderer modules read.
 * - `AutoQuality` is the frame-time governor (pure, unit tested). Ceiling stays `high` — **ultra is manual**.
 * - `DrawGovernor` is the old shadow/fauna draw-call governor, moved out of main.ts unchanged in behaviour.
 * - `getGfxMode`/`setGfxMode` keep the player's choice (auto / low / medium / high / ultra) on this device only.
 */
export type Q = 'low' | 'medium' | 'high' | 'ultra';
export type GfxMode = Q | 'auto';

export interface Profile {
  q: Q;
  soft: boolean;
  shadows: boolean;
  pixelRatio: number;
  /** share of the grass instances that are drawn (instances are shuffled, so any prefix is uniform) */
  grassDensity: number;
  /** metres at which grass starts to dither away (it is gone 25 m later) */
  grassFade: number;
  trample: boolean;
  windSway: boolean;
  /** distant trees as flat billboards from an atlas rendered at load */
  impostors: boolean;
  /** trees closer than this stay full meshes (Infinity when impostors are off) */
  treeNear: number;
  /** 0 flat tinted surface · 1 animated normals, fresnel, sky reflection, foam · 2 adds the vertex wave */
  water: 0 | 1 | 2;
  /** screen-space bloom pass (desktop) and the sun glow overlay (phones) */
  bloom: boolean;
  atmosphere: boolean;
  /** terrain: second texture scale, macro colour noise, wet sand, triplanar rock */
  groundDetail: 0 | 1 | 2;
  rainStreaks: number;
  /** G163: contact / soft shadow feel (ultra only; consumers may ignore) */
  contactShadow: boolean;
}

/** LEAD (WD-1 device runs): `?pr=1.5` forces the render pixel ratio (0.75..3) so one link A/B-tests resolution on the phone. */
export function prOverride(search: string): number | null {
  const v = Number(new URLSearchParams(search).get('pr'));
  return Number.isFinite(v) && v >= 0.75 && v <= 3 ? v : null;
}

export function profileFor(q: Q, ctx: { software: boolean; saver: boolean; dpr?: number }): Profile {
  const soft = ctx.software || q === 'low' || ctx.saver;
  const dpr = ctx.dpr ?? 2;
  const ultra = q === 'ultra' && !soft;
  const highish = q === 'high' || ultra;
  let pr = 1;
  if (!soft) {
    if (ultra) pr = Math.min(dpr, 2);
    else if (q === 'high') pr = Math.min(dpr, 2); // LEAD perf 2026-12-07: was 2.5 (denser than Ultra) — 56 % more pixels than 2× on an iPhone
    else if (q === 'medium') pr = Math.min(dpr, 1.5); // LEAD perf: was 1.75
    const forced = typeof location !== 'undefined' ? prOverride(location.search) : null;
    if (forced !== null) pr = Math.min(forced, dpr);
  }
  return {
    q,
    soft,
    shadows: !soft,
    // G157/G163: high ~AA density; ultra locks DPR≤2 with farther grass/trees (AA travel feel).
    pixelRatio: pr,
    grassDensity: ctx.saver ? 0.4 : 1,
    grassFade: ultra ? 150 : q === 'high' ? 95 : q === 'medium' ? 60 : 38,
    trample: q !== 'low' && !ctx.saver,
    windSway: !ctx.saver,
    impostors: q !== 'low' && !ctx.saver,
    treeNear: q === 'low' || ctx.saver ? Infinity : ultra ? 210 : q === 'high' ? 130 : 80,
    water: ctx.saver || q === 'low' ? 0 : q === 'medium' ? 1 : 2,
    bloom: highish && !soft,
    atmosphere: q !== 'low' && !ctx.saver,
    groundDetail: q === 'low' || ctx.saver ? 0 : q === 'medium' ? 1 : 2,
    rainStreaks: ctx.saver ? 0 : ultra ? 2200 : q === 'high' ? 1400 : q === 'medium' ? 650 : 240,
    contactShadow: ultra,
  };
}

const ORDER: Q[] = ['low', 'medium', 'high', 'ultra'];
export const stepDown = (q: Q): Q => ORDER[Math.max(0, ORDER.indexOf(q) - 1)]!;
export const stepUp = (q: Q): Q => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(q) + 1)]!;

const MODE_KEY = 'tf_gfx';
export function getGfxMode(): GfxMode {
  try {
    const url = new URLSearchParams(location.search).get('q');
    if (url === 'low' || url === 'medium' || url === 'high' || url === 'ultra') return url;
    const v = localStorage.getItem(MODE_KEY);
    return v === 'low' || v === 'medium' || v === 'high' || v === 'ultra' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
export function setGfxMode(m: GfxMode): void {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* private mode: the choice just lasts for this page */
  }
}

export interface AutoOpts {
  /** mean frame time above this for a whole window → one tier down */
  slowMs: number;
  /** mean frame time below this → may go up */
  fastMs: number;
  windowMs: number;
  upEveryMs: number;
}
// LEAD (owner 2026-12-07 "the game jerks"): was slow 20 / fast 18 / up every 60 s — a 2 ms gap made a heavy scene flip
// down and back up every minute, and every flip recompiles shaders (a visible hitch) and changes resolution (frame "noise").
export const AUTO_DEFAULTS: AutoOpts = { slowMs: 20, fastMs: 12, windowMs: 5000, upEveryMs: 300_000 };

/**
 * Frame-time governor. Feed it every frame; it answers with a new tier when one is due.
 * Down: the mean frame over a full 5 s window is > 20 ms. Up: at most once a minute, and never above a
 * ceiling that is lowered whenever a step up is followed by a step down within 30 s (no ping-pong).
 * Default ceiling is **high** — ultra is opt-in from the menu / `?q=ultra`.
 */
export class AutoQuality {
  private readonly o: AutoOpts;
  private winStart = -1;
  private sum = 0;
  private n = 0;
  private lastChange = -1e9;
  ceiling: Q = 'high';

  constructor(o: Partial<AutoOpts> = {}) {
    this.o = { ...AUTO_DEFAULTS, ...o };
  }

  /** Call after any tier change (ours or the player's) so shader compiles do not count against the new tier. */
  reset(now: number): void {
    this.winStart = now;
    this.sum = 0;
    this.n = 0;
  }

  frame(now: number, ms: number, q: Q): Q | null {
    if (this.winStart < 0) {
      this.reset(now);
      this.lastChange = now;
    }
    if (ms > 0 && ms < 1000) {
      this.sum += ms;
      this.n++;
    }
    if (now - this.winStart < this.o.windowMs) return null;
    const mean = this.n ? this.sum / this.n : 0;
    this.reset(now);
    if (mean === 0) return null;
    if (mean > this.o.slowMs && q !== 'low') {
      this.ceiling = stepDown(q); // LEAD: a tier that was too slow is not tried again this session (no down/up ping-pong)
      this.lastChange = now;
      return stepDown(q);
    }
    if (mean > 0 && mean < this.o.fastMs && q !== this.ceiling && ORDER.indexOf(q) < ORDER.indexOf(this.ceiling)) {
      if (now - this.lastChange >= this.o.upEveryMs) {
        this.lastChange = now;
        return stepUp(q);
      }
    }
    return null;
  }
}

/**
 * The draw-call governor: the shadow pass re-draws every caster, so more than 146 calls with shadows on switches
 * them off (blob shadows remain); above 150 without shadows the fauna is thinned a step at a time and restored
 * slowly when there is room again.
 */
export class DrawGovernor {
  shadowGoverned = false;
  private overSince = 0;
  private hardSince = 0;
  private softSince = 0;

  /** Returns what changed so the caller can recompile materials / adjust fauna. */
  update(now: number, calls: number, o: { shadowsOn: boolean; composer: boolean; pressure: number }): { shadowsOff: boolean; pressure: number } {
    let shadowsOff = false;
    let pressure = o.pressure;
    if (o.shadowsOn && !o.composer && calls > 146) {
      if (!this.overSince) this.overSince = now;
      if (now - this.overSince > 600) {
        shadowsOff = true;
        this.shadowGoverned = true;
      }
    } else this.overSince = 0;
    if (!o.composer) {
      if (calls > 150 && !o.shadowsOn) {
        if (!this.hardSince) this.hardSince = now;
        if (now - this.hardSince > 800 && pressure < 3) {
          pressure++;
          this.hardSince = now;
        }
      } else {
        this.hardSince = 0;
        if (calls < 125 && pressure > 0) {
          if (!this.softSince) this.softSince = now;
          if (now - this.softSince > 6000) {
            pressure--;
            this.softSince = now;
          }
        } else this.softSince = 0;
      }
    }
    return { shadowsOff, pressure };
  }

  /** A tier change gives shadows another chance. */
  resetShadows(): void {
    this.shadowGoverned = false;
  }
}

/** The profile everybody reads. `applyQuality` in main.ts replaces it whenever tier / saver change. */
export const gfx: { p: Profile } = { p: profileFor('medium', { software: false, saver: false }) };
