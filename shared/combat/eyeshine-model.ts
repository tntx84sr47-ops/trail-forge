/**
 * EYESHINE (COMBAT, claude5) — at night many animals' eyes shine back in a lantern's light: the tapetum lucidum behind
 * the retina returns the light toward its source, so the glow is seen only near the light's line (the family carries
 * the lanterns; the camera stands just behind them) and only when the animal looks your way. Pure; no three.js.
 *
 * Real colours (field guides, «eyeshine» charts): canids yellow-green to green, deer green to blue-green, raccoon
 * yellow-amber, wild boar a faint amber-orange, crocodilians red-orange, wolf spiders / harvestmen tiny blue-green,
 * owls / bats faint red, fish (pike) faint silver-green. People, birds (ravens: no tapetum) and spirits: none.
 */

/** Creature id → eyeshine colour (hex) and strength 0..1; absent = no eyeshine. */
export const EYESHINE: Readonly<Record<string, { c: number; k: number }>> = {
  touched_wolf: { c: 0xc8e85a, k: 1 },
  shadow_leaper: { c: 0xa8f070, k: 0.9 },
  touched_raccoon: { c: 0xffd35a, k: 0.95 },
  touched_boar: { c: 0xffa24a, k: 0.45 },
  touched_gator: { c: 0xff6a2a, k: 0.9 },
  touched_pike: { c: 0xcfe8c0, k: 0.35 },
  touched_eel: { c: 0xcfe8c0, k: 0.3 },
  cave_bat: { c: 0xff7a5a, k: 0.35 },
  harvestman_spider: { c: 0x8ff0dc, k: 0.6 },
  murk_mole: { c: 0xffc878, k: 0.3 },
  boss_white_elk: { c: 0x9cf0a8, k: 1 },
  boss_dark_deer: { c: 0x7ce0b8, k: 0.95 },
  boss_tinnik: { c: 0xff7a3a, k: 0.7 },
  boss_python_king: { c: 0xffd070, k: 0.5 },
};

export const EYE = {
  /** A lantern's useful reach for eyeshine (m). */
  reach: 26,
  /** cos of the head-to-camera angle where the shine starts / is full (it looks at you). */
  faceFrom: 0.45,
  faceFull: 0.92,
  /** Glint size (m) at k = 1. */
  size: 0.4, // the glint with its soft halo (the bright core is ~ a third of it)
  max: 48,
} as const;

/** 0..1 darkness from the time of day (0..1, 0.5 = noon): full at night, ramps through dusk and dawn. */
export function darkness(tod: number): number {
  const t = ((tod % 1) + 1) % 1;
  const ramp = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  if (t < 0.5) return 1 - ramp(0.2, 0.26, t); // dawn: dark until 0.20, gone by 0.26
  return ramp(0.74, 0.8, t); // dusk
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Shine 0..1 for one creature: `id`, distance to the camera (m), `facing` = cos of the angle between where its head
 * points and the way to the camera, `dark` 0..1, `storm`: rain / storm halves the reach (the light is swallowed).
 */
export function eyeshine(id: string, dist: number, facing: number, dark: number, storm = false): number {
  const e = EYESHINE[id];
  if (!e || dark <= 0) return 0;
  const reach = EYE.reach * (storm ? 0.6 : 1);
  if (dist > reach || dist < 1.2) return 0;
  const near = 1 - smooth(reach * 0.55, reach, dist);
  return e.k * dark * near * smooth(EYE.faceFrom, EYE.faceFull, facing);
}

/** Half the distance between the eyes (m) from the eye socket's height above the feet (bigger head, wider eyes). */
export const eyeHalfGap = (eyeH: number): number => Math.max(0.025, Math.min(0.16, eyeH * 0.075));

// ==== NIGHT-EYES (COMBAT) ====

/** Deterministic 0..1 hash of two integers (cells, cycles, uids). */
export function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A creature uid → a stable integer seed. */
export function seedOf(uid: string): number {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ uid.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Blinks: a blink lasts ~0.22 s (lids fully down for the middle ~0.13 s), every 2.5–6 s, own rhythm per creature (animals blink less often than people). */
export const BLINK = { min: 2.5, max: 6, shut: 0.22 } as const;

/** 0..1 how open the eyes are at time `t` (s) for the creature `seed`: 1 most of the time, 0 in the middle of a blink. */
export function blinkOpen(seed: number, t: number): number {
  // walk whole cycles from a per-creature phase; each cycle has its own length
  const span = BLINK.max - BLINK.min;
  const avg = BLINK.min + span / 2;
  let c = Math.floor((t + hash01(seed, 7) * avg) / avg) - 1;
  let start = c * avg - hash01(seed, 7) * avg;
  for (let i = 0; i < 4; i++) {
    const len = BLINK.min + span * hash01(seed, c);
    if (t < start + len) {
      const into = start + len - t; // the blink sits at the cycle's end
      if (into > BLINK.shut) return 1;
      const k = into / BLINK.shut; // 1 → 0 across the blink
      return Math.max(0, Math.min(1, (Math.abs(k - 0.5) - 0.2) / 0.3));
    }
    start += len;
    c++;
  }
  return 1;
}

/**
 * Wolf spiders in the grass: their eyes are tiny mirrors, so a lantern held at eye level makes the grass sparkle with
 * blue-green points a few metres out (naturalists find spiders this way). Seen only near the light's line, so only
 * close to the hero and in front of the camera; each glint twinkles as the spider turns.
 */
export const SPIDER = { cell: 1.6, reach: 9, near: 1.5, p: 0.2, max: 36, c: 0x9ff7e6, size: 0.42 } as const;

export interface Sparkle {
  x: number;
  z: number;
  a: number;
}

/**
 * Sparkles around the hero (`hx`, `hz`) seen from the camera (`cx`, `cz`), facing `(fx, fz)` (unit, ground plane);
 * `dark` 0..1, `storm`, time `t` (s). `out` is filled (cleared first) and returned; at most SPIDER.max.
 */
export function spiderSparkles(hx: number, hz: number, cx: number, cz: number, fx: number, fz: number, dark: number, storm: boolean, t: number, out: Sparkle[]): Sparkle[] {
  out.length = 0;
  if (dark <= 0.05) return out;
  const C = SPIDER.cell;
  const R = SPIDER.reach;
  const i0 = Math.floor((hx - R) / C);
  const i1 = Math.floor((hx + R) / C);
  const j0 = Math.floor((hz - R) / C);
  const j1 = Math.floor((hz + R) / C);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      if (hash01(i, j) > SPIDER.p) continue;
      const x = (i + 0.15 + 0.7 * hash01(j, i + 911)) * C;
      const z = (j + 0.15 + 0.7 * hash01(i + 433, j)) * C;
      const dh = Math.hypot(x - hx, z - hz);
      if (dh > R) continue;
      const dx = x - cx;
      const dz = z - cz;
      const d = Math.hypot(dx, dz);
      if (d < SPIDER.near) continue;
      const ahead = (dx * fx + dz * fz) / d; // in front of the camera, near its line
      if (ahead < 0.55) continue;
      const fade = (1 - smooth(R * 0.55, R, dh)) * smooth(0.55, 0.85, ahead);
      const ph = hash01(i * 7 + 3, j * 5 + 1) * 6.283;
      const w = 0.6 + 1.4 * hash01(i + 17, j + 29);
      const tw = Math.max(0, Math.sin(t * w + ph));
      const a = dark * (storm ? 0.35 : 1) * fade * (0.35 + 0.65 * tw * tw);
      if (a < 0.04) continue;
      out.push({ x, z, a });
      if (out.length >= SPIDER.max) return out;
    }
  }
  return out;
}

/** A creature whose eyes shine this frame, for the minimap: where, its colour, how bright. */
export interface Watcher {
  x: number;
  z: number;
  yaw: number;
  c: number;
  a: number;
}
