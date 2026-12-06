/**
 * ITEMS OD-2c (owner directive 2026-12-05): hero craft animation by kind of work, instead of one generic "chop" overlay.
 *
 *   craftStyle(recipeId) → 'forge' | 'sew' | 'carve' | 'twist' | 'cook' | 'grind' | 'scrape' | 'build'
 *   craftTool(style)     → what the right hand holds ('hammer' | 'needle' | 'knife' | 'spoon' | 'pestle' | 'scraper' | null)
 *   craftPose(T, style, progress, duration, t) writes joint targets into a PoseVec (same keys and signs as pose.ts)
 *
 * - Strokes follow the sim's craft beat: one craftHit every CRAFT_BEAT s of job progress, contact at the END of each beat
 *   (when the sound / sparks fire), so hammer, needle or knife land on the beat.
 * - Every 5th beat the hero checks the piece (both hands bring it to the chest and turn it) — a pause that reads as
 *   care, not a loop.
 * - The last FINISH_SEC of a job: the hero raises the finished piece with both hands and looks at it.
 * - Pure (no three.js), so root tests can check it. Angles in radians: sRx < 0 raises an arm forward, eRx < 0 bends the
 *   elbow, torsoRX > 0 leans forward, hLx < 0 lifts a thigh, kLx > 0 bends a knee, bodyY < 0 lowers the body.
 */
/** The joint targets craftPose writes (same keys as pose.ts PoseVec; kept local so root tests never load three.js). */
export type PoseVec = Record<
  'bodyY' | 'torsoY' | 'torsoRX' | 'torsoRY' | 'torsoRZ' | 'headRX' | 'headRY' | 'sLx' | 'sLy' | 'sLz' | 'sRx' | 'sRy' | 'sRz' | 'eLx' | 'eRx' | 'hLx' | 'hLz' | 'hRx' | 'hRz' | 'kLx' | 'kRx' | 'fLx' | 'fRx',
  number
>;

export const CRAFT_BEAT = 0.6;
export const FINISH_SEC = 0.5;
export const INSPECT_EVERY = 5;
export const CRAFT_STYLES = ['forge', 'sew', 'carve', 'twist', 'cook', 'grind', 'scrape', 'build'] as const;
export type CraftStyle = (typeof CRAFT_STYLES)[number];

const BY_ID: Record<string, CraftStyle> = {
  craft_plank: 'carve', craft_rope: 'twist', craft_leather: 'scrape', craft_charcoal: 'cook', craft_ingot: 'forge',
  craft_cloth: 'sew', craft_flour: 'grind', craft_bread: 'cook', craft_jerky: 'cook', craft_brick: 'forge',
  craft_bandage: 'sew', craft_sling: 'carve', craft_hammer: 'forge', craft_seed: 'grind', craft_water: 'cook',
  craft_feed: 'grind', craft_trade_pack: 'twist', craft_lasso: 'twist', craft_cloth_hat: 'sew', craft_hide_vest: 'sew',
  craft_trail_boots: 'sew', craft_ranger_bag: 'sew', craft_hide_pants: 'sew', craft_leather_gloves: 'sew',
  craft_axe: 'forge', craft_pick: 'forge', craft_saddle: 'sew', craft_repair_kit: 'forge',
  // IQ2 I1 processed materials and tier-2 gear
  craft_thread: 'twist', craft_strap: 'carve', craft_resin: 'cook', craft_waxed_leather: 'scrape', craft_canvas: 'scrape',
  craft_rivet: 'forge', craft_waxed_boots: 'sew', craft_canvas_coat: 'sew', craft_field_hat: 'sew', craft_work_gloves: 'sew',
  craft_canvas_pack: 'sew', craft_iron_rod: 'forge', craft_iron_sheet: 'forge',
  craft_pack_saddle: 'carve', craft_horse_blanket: 'sew',
};
/** Style for a recipe id; unknown ids by name hints, then the standing builder's hammer. */
export function craftStyle(recipeId: string | undefined | null): CraftStyle {
  const id = String(recipeId ?? '');
  if (BY_ID[id]) return BY_ID[id]!;
  if (/cloth|hat|vest|boot|pants|glove|bag|bandage/.test(id)) return 'sew';
  if (/rope|lasso|net/.test(id)) return 'twist';
  if (/bread|jerky|stew|soup|meal|water|cook/.test(id)) return 'cook';
  if (/flour|feed|seed|grind/.test(id)) return 'grind';
  if (/plank|bow|sling|carve|arrow/.test(id)) return 'carve';
  if (/ingot|brick|axe|pick|sword|tool|kit|hammer/.test(id)) return 'forge';
  return 'build';
}
export function craftTool(style: CraftStyle): string | null {
  return style === 'forge' || style === 'build' ? 'hammer'
    : style === 'sew' ? 'needle'
    : style === 'carve' ? 'knife'
    : style === 'cook' ? 'spoon'
    : style === 'grind' ? 'pestle'
    : style === 'scrape' ? 'scraper'
    : null;
}
/** Seated / kneeling styles lower the body (the grounding layer must not fight them). */
export const LOW_STYLES: ReadonlySet<CraftStyle> = new Set(['sew', 'carve', 'cook', 'grind', 'scrape']);

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number) => { const v = clamp01(x); return v * v * (3 - 2 * v); };

/** Beat state for a job: u = 0..1 inside the current beat (contact at 1), n = beat index, inspect / finish weights. */
export function craftBeat(progress: number, duration: number) {
  const pr = Math.max(0, Number(progress) || 0);
  const n = Math.floor(pr / CRAFT_BEAT);
  const u = (pr - n * CRAFT_BEAT) / CRAFT_BEAT;
  const left = Math.max(0, (Number(duration) || 0) - pr);
  const finish = duration > FINISH_SEC * 2 ? ease(1 - left / FINISH_SEC) : 0;
  const inspect = n % INSPECT_EVERY === INSPECT_EVERY - 1 ? Math.sin(Math.PI * u) : 0;
  /** stroke curve: slow wind-up (0 → 1 by u = .72), fast strike back to 0 at u = 1 */
  const wind = u < 0.72 ? ease(u / 0.72) : 1 - ease((u - 0.72) / 0.28);
  /** strike pulse: peaks at contact (u → 1) and the first instant after (u → 0) */
  const hit = Math.max(ease((u - 0.8) / 0.2), 1 - ease(u / 0.15));
  return { n, u, wind, hit, inspect: inspect * (1 - finish), finish };
}

export function craftPose(T: PoseVec, style: CraftStyle, progress: number, duration: number, t = 0): void {
  const b = craftBeat(progress, duration);
  const w = b.wind * (1 - b.inspect) * (1 - b.finish);
  const h = b.hit * (1 - b.inspect) * (1 - b.finish);
  const breath = Math.sin(t * 2) * 0.008;
  T.torsoY += breath;
  switch (style) {
    case 'forge':
    case 'build': {
      // standing at the bench: left hand steadies the piece (tongs), right hammer rises high and falls on the beat
      const low = style === 'build' ? 0.12 : 0;
      T.hLx = -0.18; T.hRx = 0.22; T.kLx = 0.28 + 0.12 * h; T.kRx = 0.18 + 0.08 * h; T.hLz = 0.08; T.hRz = -0.08;
      T.bodyY = -0.04 - 0.03 * h - low;
      T.torsoRX = 0.22 + low - 0.12 * w + 0.16 * h;
      T.torsoRY = -0.18 + 0.1 * w;
      T.sLx = -0.95; T.eLx = -1.05; T.sLz = 0.18;
      T.sRx = -0.85 - 1.65 * w + 0.15 * h; T.eRx = -0.35 - 0.95 * w; T.sRz = -0.12 - 0.12 * w;
      T.headRX = 0.32 + 0.06 * h; T.headRY = 0.12;
      break;
    }
    case 'sew': {
      // cross-legged: fabric in the lap, the needle goes in, then a long pull up and out to the side
      T.bodyY = -0.44; T.hLx = -1.38; T.hRx = -1.38; T.hLz = 0.32; T.hRz = -0.32; T.kLx = 1.9; T.kRx = 1.9;
      T.torsoRX = 0.32 + 0.04 * h; T.torsoRY = -0.06 * w;
      T.sLx = -0.75; T.eLx = -1.35; T.sLz = 0.12;
      const pull = (b.u < 0.75 ? ease((b.u - 0.1) / 0.55) : 1 - ease((b.u - 0.75) / 0.25)) * (1 - b.inspect) * (1 - b.finish);
      T.sRx = -0.7 - 0.85 * pull; T.sRz = -0.15 - 0.75 * pull; T.eRx = -1.45 + 1.0 * pull;
      T.headRX = 0.42 - 0.1 * pull; T.headRY = -0.25 * pull;
      break;
    }
    case 'carve': {
      // kneeling on one knee: the stick against the chest, the knife pushes away in short strokes
      T.bodyY = -0.38; T.hLx = -1.45; T.kLx = 1.45; T.hRx = 0.1; T.kRx = 1.65;
      T.torsoRX = 0.36 + 0.05 * h; T.torsoRY = -0.1;
      T.sLx = -1.05; T.eLx = -1.25; T.sLz = 0.22;
      T.sRx = -0.95 - 0.35 * h + 0.1 * w; T.eRx = -1.6 + 0.85 * h; T.sRz = -0.3 + 0.15 * h;
      T.headRX = 0.4;
      break;
    }
    case 'twist': {
      // standing: both forearms in front, hands roll the strands against each other
      const r = Math.sin(((progress || 0) / CRAFT_BEAT) * Math.PI * 2) * (1 - b.inspect) * (1 - b.finish);
      T.hLx = -0.08; T.hRx = 0.08; T.kLx = 0.12; T.kRx = 0.12;
      T.torsoRX = 0.14; T.torsoRY = 0.06 * r; T.torsoRZ = 0.03 * r;
      T.sLx = -0.75 + 0.3 * r; T.sRx = -0.75 - 0.3 * r; T.eLx = -1.45 - 0.3 * r; T.eRx = -1.45 + 0.3 * r;
      T.sLz = -0.05; T.sRz = 0.05; T.headRX = 0.4; T.kLx = 0.2 + 0.06 * r; T.kRx = 0.2 - 0.06 * r;
      break;
    }
    case 'cook': {
      // squatting by the fire: left hand holds the pot, right stirs in a slow circle, a look into the pot now and then
      const a = ((progress || 0) / (CRAFT_BEAT * 2)) * Math.PI * 2;
      T.bodyY = -0.42; T.hLx = -1.35; T.hRx = -1.35; T.kLx = 1.85; T.kRx = 1.85; T.hLz = 0.18; T.hRz = -0.18;
      T.torsoRX = 0.42; T.sLx = -1.05; T.eLx = -0.75; T.sLz = 0.2;
      T.sRx = -1.15 + 0.22 * Math.cos(a); T.sRz = -0.18 + 0.2 * Math.sin(a); T.eRx = -0.75 - 0.2 * Math.sin(a);
      T.torsoRY = 0.06 * Math.sin(a); T.headRX = 0.38;
      break;
    }
    case 'grind': {
      // kneeling over the mortar: both hands on the pestle, lift and press down on the beat
      T.bodyY = -0.46; T.hLx = -1.5; T.hRx = -1.5; T.kLx = 1.95; T.kRx = 1.95;
      T.torsoRX = 0.3 + 0.22 * h - 0.06 * w;
      T.sLx = T.sRx = -0.6 - 0.45 * w + 0.15 * h; T.eLx = T.eRx = -0.45 - 0.55 * w + 0.2 * h; T.sLz = 0.24; T.sRz = -0.24;
      T.headRX = 0.36;
      break;
    }
    case 'scrape': {
      // kneeling at a stretched hide: both arms push the scraper forward on the beat, pull back slowly
      T.bodyY = -0.44; T.hLx = -1.5; T.hRx = -1.5; T.kLx = 1.95; T.kRx = 1.95;
      const push = 1 - w;
      T.torsoRX = 0.48 + 0.2 * push;
      T.sLx = T.sRx = -0.85 - 0.45 * push; T.eLx = T.eRx = -1.2 + 0.75 * push; T.sLz = 0.2; T.sRz = -0.2;
      T.headRX = 0.3;
      break;
    }
  }
  if (b.inspect > 0) {
    const k = b.inspect;
    // both hands bring the piece to the chest, the body turns it slowly in the light
    const turn = Math.sin(t * 2.2) * 0.15;
    T.sLx += (-0.95 - T.sLx) * k; T.sRx += (-0.95 - T.sRx) * k; T.eLx += (-1.05 - T.eLx) * k; T.eRx += (-1.05 - T.eRx) * k;
    T.sLz += (-0.22 - T.sLz) * k; T.sRz += (0.22 - T.sRz) * k;
    T.headRX += (0.32 - T.headRX) * k; T.headRY += (0 - T.headRY) * k; T.torsoRY += (turn - T.torsoRY) * k;
  }
  if (b.finish > 0) {
    // done: both hands raise the finished piece and the head follows it
    const k = b.finish;
    T.sLx += (-1.85 - T.sLx) * k; T.sRx += (-1.85 - T.sRx) * k; T.eLx += (-0.55 - T.eLx) * k; T.eRx += (-0.55 - T.eRx) * k;
    T.sLz += (-0.18 - T.sLz) * k; T.sRz += (0.18 - T.sRz) * k;
    T.headRX += (-0.28 - T.headRX) * k; T.headRY *= 1 - k; T.torsoRX += (-0.05 - T.torsoRX) * k; T.torsoRY *= 1 - k;
  }
}

// -------------------------------------------------------------------------- OD-2c stage 2: repair / refit gestures

/**
 * Repair and refit are instant in the sim (one toast). The hero still shows the work: a short timed gesture played on
 * that toast with the same poses — repair = a few hammer taps on the piece + the finish look; refit of clothes = a few
 * stitches; refit of a tool = whetstone / scraper strokes. Length = FLASH_BEATS beats + the finish.
 */
export const FLASH_BEATS = 4;
export const FLASH_SEC = FLASH_BEATS * CRAFT_BEAT + FINISH_SEC;
export type CraftFlash = { style: CraftStyle; dur: number; tool: string | null };
export function flashFor(ev: { type: string; key?: string; args?: Record<string, unknown> }): CraftFlash | null {
  if (ev.type !== 'toast' || !ev.key) return null;
  const item = String(ev.args?.item ?? '');
  let style: CraftStyle | null = null;
  if (ev.key === 'toast.repaired') style = 'forge';
  else if (ev.key.startsWith('toast.refit_') && ev.key !== 'toast.refit_bench' && ev.key !== 'toast.refit_same') {
    style = craftStyle(`craft_${item}`) === 'sew' ? 'sew' : 'scrape';
  }
  return style ? { style, dur: FLASH_SEC, tool: craftTool(style) } : null;
}

// ------------------------------------------------------------------------------ OD-2c stage 3: gather by resource

/**
 * Gathering used two generic poses: fiber and scrap shared one "pull with both hands" bend, and a carcass got the same
 * overhead axe chop as a tree. Now (trees and stone keep their chop / pick swings):
 *  - fiber   — crouched, the left hand gathers a bundle, the sickle sweeps across from the right on the cycle;
 *  - scrap   — on one knee, short pick-taps into the heap, a glance at what came loose;
 *  - carcass — kneeling at the hide, left hand holds it, the knife draws back towards the body (hide / meat).
 * The cycle is the sim's work cycle (WorkState t / cycle); contact (gatherHit, sound) at its end, like the craft beat.
 */
export const GATHER_KINDS = ['fiber', 'scrap', 'carcass'] as const;
export type GatherKind = (typeof GATHER_KINDS)[number];
export const isGatherKind = (k: unknown): k is GatherKind => GATHER_KINDS.includes(k as GatherKind);
export function gatherTool(kind: GatherKind): string { return kind === 'fiber' ? 'sickle' : kind === 'scrap' ? 'pick' : 'knife'; }

export function gatherPose(T: PoseVec, kind: GatherKind, t: number, cycle: number): void {
  const c = Math.max(0.1, Number(cycle) || 1);
  const u = clamp01((Number(t) || 0) / c);
  const w = u < 0.72 ? ease(u / 0.72) : 1 - ease((u - 0.72) / 0.28);
  const h = Math.max(ease((u - 0.8) / 0.2), 1 - ease(u / 0.15));
  switch (kind) {
    case 'fiber': {
      T.bodyY = -0.3; T.hLx = -0.95; T.hRx = -0.75; T.kLx = 1.25; T.kRx = 1.05; T.hLz = 0.15; T.hRz = -0.15;
      T.torsoRX = 0.55 + 0.06 * h; T.torsoRY = 0.25 * w - 0.3 * h;
      T.sLx = -1.0 - 0.15 * h; T.eLx = -0.35; T.sLz = -0.1;
      T.sRx = -0.85 - 0.2 * w; T.sRz = -0.65 * w + 0.35 * h; T.eRx = -0.5 - 0.3 * w;
      T.headRX = 0.3; T.headRY = -0.1 * w;
      break;
    }
    case 'scrap': {
      T.bodyY = -0.36; T.hLx = -1.45; T.kLx = 1.45; T.hRx = 0.1; T.kRx = 1.65;
      T.torsoRX = 0.45 + 0.12 * h - 0.08 * w;
      T.sRx = -0.8 - 1.0 * w + 0.15 * h; T.eRx = -0.5 - 0.6 * w; T.sLx = -0.75; T.eLx = -0.7; T.sLz = 0.15;
      T.headRX = 0.35 - 0.15 * ease((u - 0.05) / 0.2) * (1 - ease((u - 0.4) / 0.2)); T.headRY = 0.2 * (1 - ease(u / 0.4));
      break;
    }
    case 'carcass': {
      T.bodyY = -0.44; T.hLx = -1.5; T.hRx = -1.5; T.kLx = 1.95; T.kRx = 1.95;
      T.torsoRX = 0.5 + 0.06 * w;
      T.sLx = -0.8; T.eLx = -0.55; T.sLz = 0.12;
      T.sRx = -1.0 + 0.25 * w; T.eRx = -0.6 - 0.9 * h; T.sRz = -0.15;
      T.headRX = 0.38;
      break;
    }
  }
}

// ------------------------------------------------------------------------- OD-2c stage 4: a tree falls (felled)

/**
 * When the last cycle fells a tree (gatherHit with `felled`), the hero does not just freeze: the axe drops to the side,
 * the body leans back, a hand shades the eyes while he watches the trunk go down, then wipes the brow. FELL_SEC long;
 * plays while idle or still in the chop pose (the work ends with the node).
 */
export const FELL_SEC = 1.9;
export const isFelled = (ev: { type: string; felled?: unknown; kind?: unknown }): boolean => ev.type === 'gatherHit' && ev.felled === true && ev.kind === 'tree';

export function fellPose(T: PoseVec, t: number): void {
  const x = clamp01((Number(t) || 0) / FELL_SEC);
  const watch = ease(x / 0.15) * (1 - ease((x - 0.6) / 0.15)); // look up, hand over the eyes
  const wipe = ease((x - 0.62) / 0.12) * (1 - ease((x - 0.88) / 0.12)); // wipe the brow
  const sway = Math.sin(x * Math.PI * 3) * 0.04 * watch;
  T.torsoRX = -0.14 * watch + 0.08 * wipe;
  T.torsoRY = 0.12 * watch + sway;
  T.headRX = -0.5 * watch + 0.15 * wipe;
  T.hLx = -0.12 * watch; T.hRx = 0.18 * watch; T.kLx = 0.15 * watch; T.kRx = 0.1;
  // right hand: the axe hangs at the side
  T.sRx = -0.15; T.sRz = -0.1; T.eRx = -0.25;
  // left hand: shade the eyes, then the forearm passes over the forehead
  T.sLx = -2.05 * watch - 1.9 * wipe; T.eLx = -1.95 * watch - 2.0 * wipe; T.sLz = 0.15 - 0.35 * watch - 0.2 * wipe;
  T.sLy = -0.25 * wipe * Math.sin(x * Math.PI * 10);
}

// ------------------------------------------------------------------------------- OD-2c stage 5: eat / drink

/**
 * Eating and drinking used one generic "hand to the face" arc with an empty hand. Now, on `toast.eat` / `toast.drink`:
 *  - eat   — the food (meat prop) in the right hand, three bites: hand to the mouth, a small head dip, then chewing nods
 *            while the hand lowers; the left hand rests;
 *  - drink — the waterskin rises to the mouth, the head tips back for a few swallows, then it comes down; the left hand
 *            on the hip.
 */
export const MEAL_SEC = 2.4;
export type MealKind = 'eat' | 'drink';
export function mealFor(ev: { type: string; key?: string }): MealKind | null {
  return ev.type === 'toast' && ev.key === 'toast.eat' ? 'eat' : ev.type === 'toast' && ev.key === 'toast.drink' ? 'drink' : null;
}
export const mealTool = (k: MealKind): string => (k === 'eat' ? 'meat' : 'water_skin');

export function mealPose(T: PoseVec, kind: MealKind, t: number): void {
  const x = clamp01((Number(t) || 0) / MEAL_SEC);
  const inOut = ease(x / 0.12) * (1 - ease((x - 0.88) / 0.12)); // into the gesture and back to rest
  T.torsoY += Math.sin(t * 2) * 0.006;
  if (kind === 'eat') {
    // three bites, each: up to the mouth (bite), down a little while chewing
    const b = (x * 3) % 1;
    const up = Math.sin(Math.PI * clamp01(b / 0.55)) * inOut;
    const chew = Math.sin(clamp01((b - 0.45) / 0.55) * Math.PI * 4) * 0.05 * inOut;
    T.sRx = -0.55 * inOut - 0.75 * up; T.eRx = -0.9 * inOut - 1.15 * up; T.sRz = 0.05 * inOut + 0.3 * up;
    T.sLx = -0.15 * inOut; T.eLx = -0.4 * inOut; T.sLz = 0.1 * inOut;
    T.headRX = 0.12 * up + chew; T.torsoRX = 0.05 * inOut;
    T.hLx = -0.05 * inOut; T.hRx = 0.05 * inOut;
  } else {
    // lift, tip back and swallow, lower
    const lift = ease(x / 0.22) * (1 - ease((x - 0.8) / 0.15));
    const swallow = Math.sin(clamp01((x - 0.25) / 0.5) * Math.PI * 5) * 0.04 * lift;
    T.sRx = -0.4 * inOut - 1.25 * lift; T.eRx = -0.6 * inOut - 1.45 * lift; T.sRz = 0.05 * inOut + 0.32 * lift;
    T.headRX = -0.45 * lift + swallow; T.torsoRX = -0.1 * lift;
    T.sLx = 0.1 * inOut; T.sLz = 0.5 * inOut; T.eLx = -1.25 * inOut; // hand on the hip
    T.hLx = -0.08 * inOut; T.hRx = 0.12 * inOut; T.kLx = 0.1 * inOut;
  }
}
