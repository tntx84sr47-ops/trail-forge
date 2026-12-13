/**
 * GX-BB: far cards for habitat plants the triangle budget already dropped.
 *
 * High keeps the nearest plants until 60_000 triangles (a sapling is 318,
 * bunchgrass 63), so the ring from about 8 m to the 18 m patch edge goes bare.
 * Each dropped plant in that ring becomes one camera-facing card of 2 triangles.
 * The cards are not part of HABITAT_TRI_BUDGET and they do not cast shadows,
 * so the W10 shadow pass is unchanged and the main pass grows by 2 triangles
 * per card, not by the mesh that was trimmed.
 *
 * Pure (no three.js) so root tests can lock the ring. Medium / High / Ultra
 * only. Low, battery saver, software GL, `?bb=0` and `?habitat=0` stay off.
 */

export const BB_NEAR = 8;
export const BB_FAR = 18;
/** One quad. The instanced batch draws this many triangles per card. */
export const BB_TRIS = 2;
/** One InstancedMesh. Enough for a full high patch after the near ring is kept. */
export const BB_CAP = 768;

export const BB_KINDS = [
  'bunchgrass', 'wildflower', 'palmetto', 'fern', 'sapling', 'deadwood',
  'sedge', 'cattail', 'reed', 'scrub', 'dunegrass', 'lilypad',
] as const;

export interface HabitatPointLike {
  kind: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: number;
  distance: number;
}

export interface BillboardCard {
  kind: string;
  kindId: number;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** The plant's own scale. The baked card multiplies the real mesh bounds by this. */
  scale: number;
  variant: number;
  distance: number;
  /** sRGB hex, one of three tones so neighbours are not clones. */
  hex: number;
}

const SHAPE: Record<string, { w: number; h: number; hex: readonly number[] }> = {
  bunchgrass: { w: 0.95, h: 0.72, hex: [0x8fbf62, 0xa4d474, 0x78a852] },
  wildflower: { w: 0.7, h: 0.78, hex: [0x96c45e, 0xaed670, 0x84b050] },
  palmetto: { w: 1.28, h: 0.74, hex: [0x6a9a48, 0x7eb058, 0x588840] },
  fern: { w: 1.05, h: 0.7, hex: [0x8cbc58, 0xa2d06a, 0x78a848] },
  sapling: { w: 1.25, h: 1.75, hex: [0x62a044, 0x78b656, 0x508c3a] },
  deadwood: { w: 0.95, h: 0.48, hex: [0x8c7254, 0xa08462, 0x786248] },
  sedge: { w: 0.78, h: 0.72, hex: [0x86b45a, 0x9ac86c, 0x72a04c] },
  cattail: { w: 0.58, h: 1.55, hex: [0x7aaa4e, 0x90c060, 0x689444] },
  reed: { w: 0.6, h: 1.62, hex: [0xa8b472, 0xbcc884, 0x94a462] },
  scrub: { w: 1.25, h: 0.95, hex: [0x729450, 0x86aa60, 0x608044] },
  dunegrass: { w: 0.92, h: 0.8, hex: [0xc4b878, 0xd4c88a, 0xb0a468] },
  lilypad: { w: 0.62, h: 0.2, hex: [0x5a9458, 0x6eaa68, 0x48824a] },
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** `?bb=0` restores the trimmed look. */
export function billboardOptOut(search: string): boolean {
  return /[?&]bb=0(?:&|$)/.test(search);
}

/** `?bbatlas=0` keeps the hand-drawn cards, for an A/B against the baked meshes. */
export function billboardAtlasOptOut(search: string): boolean {
  return /[?&]bbatlas=0(?:&|$)/.test(search);
}

/** Tile UV for kind `kindId` inside a horizontal atlas of `kinds` columns. Inset keeps the filter off the neighbour. */
export function atlasTileUv(kindId: number, u: number, v: number, kinds = BB_KINDS.length): [number, number] {
  const inset = 0.5 / 128;
  const uu = inset + Math.min(1, Math.max(0, u)) * (1 - 2 * inset);
  const vv = inset + Math.min(1, Math.max(0, v)) * (1 - 2 * inset);
  return [(kindId + uu) / kinds, vv];
}

/** Habitat meshes themselves are `?habitat=0`. Cards only stand in for those meshes. */
export function habitatArtOn(search: string): boolean {
  return !/[?&]habitat=0(?:&|$)/.test(search);
}

/**
 * Same software-GL rule as the phone path in main.ts and GX-LEAF.
 * `?gpu=1` is the real phone path even when the test browser is SwiftShader.
 */
export function billboardSoftware(search: string, renderer: string, ua: string): boolean {
  if (new URLSearchParams(search).has('gpu')) return false;
  return /swiftshader|llvmpipe|software/i.test(renderer) || ua.includes('HeadlessChrome');
}

/** 0 at night, 1 at noon. Matches the grass sun-height curve. */
export function billboardSunHeight(timeOfDay: number): number {
  return Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));
}

/** Medium and above, and only when the phone path is actually drawing habitat meshes. */
export function billboardsActive(
  quality: string,
  opts: { soft: boolean; saver: boolean; enabled: boolean },
): boolean {
  if (!opts.enabled || opts.soft || opts.saver) return false;
  return quality === 'medium' || quality === 'high' || quality === 'ultra';
}

/**
 * Tip glow when the camera looks toward the sun. 0 at night and whenever the
 * ring is off, so Low / software / `?bb=0` do not change a single fragment.
 * High noon, clear, is 0.42. This is the card's own lobe: the grass and tree
 * transmission (#1495) keys off wind materials, not this batch.
 */
export function billboardSunGain(quality: string, day: number, active: boolean): number {
  if (!active) return 0;
  const lit = day <= 0 ? 0 : Math.min(1, day / 0.18);
  const tier = quality === 'medium' ? 0.85 : quality === 'ultra' ? 1.1 : 1;
  return Math.round(0.42 * tier * lit * 1e5) / 1e5;
}

export function billboardKindId(kind: string): number {
  const i = BB_KINDS.indexOf(kind as (typeof BB_KINDS)[number]);
  return i < 0 ? 0 : i;
}

/**
 * The dropped tail of a nearest-first patch, kept only inside 8–18 m.
 * `kept` is the prefix `budgetPoints` already drew as real meshes, so a plant
 * is never both a mesh and a card. Nearest cards win if the tail exceeds BB_CAP.
 */
export function billboardCards<T extends HabitatPointLike>(points: readonly T[], kept: number): BillboardCard[] {
  const out: BillboardCard[] = [];
  const start = Math.max(0, kept);
  for (let i = start; i < points.length; i++) {
    const p = points[i]!;
    if (p.distance < BB_NEAR || p.distance > BB_FAR) continue;
    const shape = SHAPE[p.kind] ?? SHAPE.bunchgrass!;
    const scale = Number.isFinite(p.scale) ? p.scale : 1;
    const variant = Math.abs(p.variant | 0) % shape.hex.length;
    out.push({
      kind: p.kind,
      kindId: billboardKindId(p.kind),
      x: p.x,
      y: p.y,
      z: p.z,
      width: shape.w * scale,
      height: shape.h * scale,
      scale,
      variant,
      distance: p.distance,
      hex: shape.hex[variant]!,
    });
    if (out.length >= BB_CAP) break;
  }
  return out;
}

/** Triangles the real meshes would have cost for these cards. */
export function replacedTris(cards: readonly { kind: string }[], trisOf: (kind: string) => number): number {
  let n = 0;
  for (const c of cards) n += trisOf(c.kind);
  return n;
}

/** How much of the day factor is used. Exported so the curve stays locked. */
export function billboardDayLit(day: number): number {
  const d = clamp01(day);
  return d <= 0 ? 0 : Math.min(1, d / 0.18);
}
