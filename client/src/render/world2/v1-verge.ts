/**
 * WORLD W146 V1-VERGE — the verge of a path (pure, no three). Where people walk, plants are trodden flat (W111/W137
 * trodden.ts); just past that strip nobody treads, mows or grazes, so the grass grows taller than the open meadow and goes
 * to seed. This is the verge's profile across a footpath (W106) or a wood trail (W134): 0 on the trodden strip, rising
 * just past its outer edge, full for a while, fading back to plain meadow about a metre out. The grass blades' vertex
 * hook (trodden.ts) reads the same numbers: taller blades, straw-gold seed tips. ?verge=0 off.
 * The verge's own plants (vergeSpots): tussocks of tall, seeding grass on both sides of every footpath and wood trail, in
 * that band; drawn near the hero only (v1-verge-plants.ts).
 */
export const V1_VERGE = {
  /** the rise just past the trodden strip's outer edge (m), the verge's whole width past that edge (m) */
  rise: 0.3,
  width: 1.1,
  /** at full verge: blades this much taller (×(1 + taller)), and their tips (above `tipFrom` of the blade) tinted to this */
  taller: 0.45,
  tipFrom: 0.5,
  seed: [1.25, 1.1, 0.6] as const,
} as const;

export function vergeOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]verge=0/.test(location.search));
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much verge there is at distance d from a path's middle whose trodden strip ends at `out` (0..1). */
export function vergeK(d: number, out: number): number {
  const V = V1_VERGE;
  return smooth(out - 0.1, out + V.rise, d) * (1 - smooth(out + V.width * 0.55, out + V.width, d));
}

/** The same profile in GLSL: `float tfVergeK(float d, float o)`. */
export const VERGE_GLSL = `
  float tfVergeK(float d, float o) {
    return smoothstep(o - 0.1, o + ${V1_VERGE.rise.toFixed(2)}, d) * (1.0 - smoothstep(o + ${(V1_VERGE.width * 0.55).toFixed(3)}, o + ${V1_VERGE.width.toFixed(2)}, d));
  }`;

export interface P2 { x: number; z: number }
export interface VergeSpot { x: number; z: number; s: number; yaw: number; tone: number }

export const V1_VERGE_PLANTS = {
  /** a clump every this many metres along each side (± jitter of that) */
  stepM: 1.6,
  jitter: 0.45,
  /** the band in metres from a line's centre: footpaths (past their half width) and wood trails (from the middle) */
  foot: { c0: 0.65, c1: 1.3 },
  trail: { c0: 1.3, c1: 1.95 },
  /** drawn within this of the hero, at most this many, re-filled when the hero has moved this far */
  drawM: 45,
  max: 900,
  refreshM: 12,
} as const;

function rng(seed: number, s: string): () => number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x297a2d39) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

/**
 * Clumps along both sides of each line, in its verge band (c0..c1 m from the centre line), every ~stepM; `keep` says
 * whether a spot may have one (not on another path, in a village, in water...). Deterministic per seed and line id.
 */
export function vergeSpots(lines: readonly { id: string; pts: readonly P2[]; c0: number; c1: number }[], seed: number, keep: (x: number, z: number) => boolean): VergeSpot[] {
  const P = V1_VERGE_PLANTS, out: VergeSpot[] = [];
  for (const l of lines) {
    const p = l.pts;
    if (p.length < 2) continue;
    for (const side of [-1, 1]) {
      const r = rng(seed, `${l.id}|${side}`);
      let i = 0, into = r() * P.stepM; // metres into segment i
      for (;;) {
        while (i < p.length - 1 && into > Math.hypot(p[i + 1]!.x - p[i]!.x, p[i + 1]!.z - p[i]!.z)) {
          into -= Math.hypot(p[i + 1]!.x - p[i]!.x, p[i + 1]!.z - p[i]!.z);
          i++;
        }
        if (i >= p.length - 1) break;
        const a = p[i]!, b = p[i + 1]!, L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
        const c = l.c0 + r() * (l.c1 - l.c0);
        const x = a.x + ux * into + uz * c * side, z = a.z + uz * into - ux * c * side;
        const s = 0.75 + r() * 0.5, yaw = r() * Math.PI * 2, tone = r();
        if (keep(x, z)) out.push({ x, z, s, yaw, tone });
        into += P.stepM * (1 + (r() * 2 - 1) * P.jitter);
      }
    }
  }
  return out;
}

/** The spots to draw round (x, z): within drawM, nearest first, at most max. */
export function vergeNear(spots: readonly VergeSpot[], x: number, z: number): VergeSpot[] {
  const P = V1_VERGE_PLANTS, r2 = P.drawM * P.drawM;
  const near: [number, VergeSpot][] = [];
  for (const s of spots) {
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d <= r2) near.push([d, s]);
  }
  if (near.length > P.max) near.sort((a, b) => a[0] - b[0]);
  return near.slice(0, P.max).map((q) => q[1]);
}
