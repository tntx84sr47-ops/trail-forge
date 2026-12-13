/**
 * GX-FOREST: species shape, age tint, and the forest-floor dress.
 * Pure (no three.js) so root tests can lock silhouettes.
 *
 * The live forest draws one mesh per Quaternius template (pine, birch, oak/common, palm).
 * This recipe replaces the icosahedron crown blobs with a cone, a vase, a wide dome, or a
 * frond crown, plus bark segments. Leaf cards are quads; the atlas alpha (not this file)
 * cuts them into clusters. Sun-through-leaf stays in GX-LEAF (#1493 / #1495): these cards
 * keep the wind key `tfwind-f-7-` and do not add a second transmission term.
 *
 * Alder and cottonwood are the lake/coast broadleaf (the packs' alder, the owner's
 * cottonwood). They share the oak dome — one mesh, one draw — and only the tint changes.
 * A second broadleaf mesh would be another draw call on a budget that is already over.
 */

export type LookKind = 'pine' | 'birch' | 'oak' | 'alder' | 'palm';
export type TreeAge = 'sapling' | 'mature';

export interface Seg {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  r0: number; r1: number;
  /** sRGB hex, multiplied into the bark atlas */
  bark: number;
}

export interface Card {
  x: number; y: number; z: number;
  w: number; h: number;
  /** Width axis yaw (radians). A second card at +π/2 crosses it. */
  yaw: number;
  /** Droop: positive tips the top of the card outward along yaw. */
  pitch: number;
  /** 1 oak photo, 2 needle fan, 3 palm frond, 4 birch photo, 5 alder/cottonwood photo */
  leaf: 1 | 2 | 3 | 4 | 5;
  /** Which leaf in the cell (0 or 1). */
  slot: number;
  rgb: number;
}

export interface TreeRecipe {
  kind: LookKind;
  age: TreeAge;
  height: number;
  segs: Seg[];
  cards: Card[];
}

export const BARK_SIDES = 5;

/** The original sheet sits in the top half of the 1024² atlas. Moss is the bottom-left cell. */
function liftUv(u: [number, number, number, number]): [number, number, number, number] {
  return [u[0], 0.5 + u[1] * 0.5, u[2], 0.5 + u[3] * 0.5];
}

/** Bark cell. u across, v up, matching a flipY image (PNG top is v = 1). */
export function atlasUv(cell: 0): [number, number, number, number] {
  const raw: [number, number, number, number] = cell === 0 ? [0, 0, 0.34, 1] : [0, 0, 0.34, 1];
  return liftUv(raw);
}

/** CC0 moss tile (ambientCG Moss001) in the bottom-left of the atlas. */
export function mossUv(): [number, number, number, number] {
  return [0.02, 0.02, 0.48, 0.48];
}

/**
 * One photographed leaf (or the needle fan / palm frond) inside the atlas.
 * Oak, birch and alder each have two photos stacked in their column.
 */
export function cardUv(leaf: 1 | 2 | 3 | 4 | 5, slot = 0): [number, number, number, number] {
  const s = slot & 1;
  const half = (u0: number, u1: number): [number, number, number, number] => {
    const v0 = s ? 0.5 : 0;
    return [u0, v0, u1, v0 + 0.5];
  };
  if (leaf === 1) return liftUv(half(0.34, 0.5));
  if (leaf === 4) return liftUv(half(0.5, 0.66));
  if (leaf === 5) return liftUv(half(0.66, 0.8));
  if (leaf === 2) return liftUv([0.8, 0.5, 1, 1]);
  return liftUv([0.8, 0, 1, 0.5]);
}

export function kindFromUrl(url: string): LookKind | null {
  if (/alder:/i.test(url)) return 'alder';
  if (/PineTree/i.test(url)) return 'pine';
  if (/BirchTree/i.test(url)) return 'birch';
  if (/CommonTree/i.test(url)) return 'oak';
  if (/PalmTree/i.test(url)) return 'palm';
  return null;
}

export function recipeTris(r: TreeRecipe): number {
  return r.segs.length * BARK_SIDES * 2 + r.cards.length * 2;
}

/** Horizontal reach of the crown, metres. The silhouette test locks pine < birch < oak. */
export function crownRadius(r: TreeRecipe): number {
  let m = 0;
  for (const c of r.cards) {
    const reach = Math.hypot(c.x, c.z) + c.w * 0.5;
    if (reach > m) m = reach;
  }
  return m;
}

/** Mean bark luminance (sRGB 0..1), so birch reads pale and pine reads dark. */
export function barkLuma(r: TreeRecipe): number {
  if (!r.segs.length) return 0;
  let s = 0;
  for (const seg of r.segs) {
    const R = ((seg.bark >> 16) & 255) / 255;
    const G = ((seg.bark >> 8) & 255) / 255;
    const B = (seg.bark & 255) / 255;
    s += 0.3 * R + 0.59 * G + 0.11 * B;
  }
  return s / r.segs.length;
}

function rng(seed: number): () => number {
  let x = seed | 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function trunk(segs: Seg[], n: number, top: number, h: number, rad: number, lean: number, curve: number, bark: number): void {
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const u = (i + 1) / n;
    const y0 = h * t * top;
    const y1 = h * u * top;
    segs.push({
      ax: Math.sin(t * 2.1) * curve, ay: y0, az: lean * t,
      bx: Math.sin(u * 2.1) * curve, by: y1, bz: lean * u,
      r0: rad * (1 - t * 0.84), r1: rad * (1 - u * 0.84), bark,
    });
  }
}

function roots(segs: Seg[], n: number, rad: number, len: number, bark: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963 + rnd() * 0.2;
    segs.push({
      ax: Math.cos(a) * rad * 0.5, ay: rad * 0.85, az: Math.sin(a) * rad * 0.5,
      bx: Math.cos(a) * len, by: 0.04, bz: Math.sin(a) * len,
      r0: rad * 0.42, r1: rad * 0.12, bark,
    });
  }
}

const PINE_BARK = 0xf0d8c8;
const BIRCH_BARK = 0xf7f3ee;
const OAK_BARK = 0xe4c8a4;
const PALM_BARK = 0xecd4b0;
const ALDER_BARK = 0xf2e2c8;
const PINE_LEAF = [0x4e9a44, 0x3d8840, 0x62ae52];
const BIRCH_LEAF = [0x8cbc58, 0xa4cc68, 0xd4c46a];
const OAK_LEAF = [0x5aa044, 0x6eb252, 0x468838];
const PALM_LEAF = [0x3e9a48, 0x58b058, 0x2e8638];

function pick(rnd: () => number, xs: number[]): number {
  return xs[Math.floor(rnd() * xs.length)]!;
}

function pine(seed: number, age: TreeAge): TreeRecipe {
  const s = age === 'sapling' ? 0.4 : 1;
  const rnd = rng(seed);
  const H = 11.2 * s;
  const spread = 1.65 * s;
  const segs: Seg[] = [];
  const cards: Card[] = [];
  trunk(segs, age === 'sapling' ? 4 : 7, 0.94, H, 0.34 * s, 0.15 * s, 0.18 * s, PINE_BARK);
  if (age === 'mature') {
    roots(segs, 4, 0.34, 1.05, PINE_BARK, rnd);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      const y = H * (0.22 + i * 0.04);
      segs.push({
        ax: Math.cos(a) * 0.2, ay: y, az: Math.sin(a) * 0.2,
        bx: Math.cos(a) * 0.85, by: y - 0.15, bz: Math.sin(a) * 0.85,
        r0: 0.06, r1: 0.02, bark: PINE_BARK,
      });
    }
  }
  const levels = age === 'sapling' ? 3 : 7;
  const per = age === 'sapling' ? 4 : 5;
  for (let level = 0; level < levels; level++) {
    const t = 0.36 + 0.58 * (level / Math.max(1, levels - 1));
    const y = H * t;
    const rad = spread * (1 - level / levels) * 0.95 + 0.22 * s;
    for (let i = 0; i < per; i++) {
      const a = (i / per) * Math.PI * 2 + level * 0.62;
      const x = Math.cos(a) * rad * 0.48;
      const z = Math.sin(a) * rad * 0.48;
      const w = rad * 1.15;
      const h = (1.45 + (1 - level / levels) * 0.55) * s;
      const rgb = pick(rnd, PINE_LEAF);
      cards.push({ x, y, z, w, h, yaw: a, pitch: 0.62, leaf: 2, slot: 0, rgb });
      cards.push({ x, y: y + 0.1 * s, z, w: w * 0.88, h: h * 0.85, yaw: a + Math.PI / 2, pitch: 0.36, leaf: 2, slot: 0, rgb: pick(rnd, PINE_LEAF) });
    }
  }
  return { kind: 'pine', age, height: H, segs, cards };
}

function birch(seed: number, age: TreeAge): TreeRecipe {
  const s = age === 'sapling' ? 0.42 : 1;
  const rnd = rng(seed ^ 0x5bd);
  const H = 9.1 * s;
  const spread = 2.55 * s;
  const segs: Seg[] = [];
  const cards: Card[] = [];
  trunk(segs, age === 'sapling' ? 4 : 6, 0.78, H, 0.2 * s, 0.35 * s, 0.28 * s, BIRCH_BARK);
  if (age === 'mature') roots(segs, 3, 0.2, 0.7, BIRCH_BARK, rnd);
  const n = age === 'sapling' ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963 + rnd() * 0.25;
    const t = 0.5 + 0.28 * (i / Math.max(1, n - 1));
    const y = H * t;
    const L = spread * (0.55 + rnd() * 0.35);
    const ox = Math.sin(t * 2.1) * 0.2 * s;
    const mx = ox + Math.cos(a) * L * 0.45;
    const mz = Math.sin(a) * L * 0.45;
    const ex = ox + Math.cos(a) * L;
    const ez = Math.sin(a) * L;
    const ey = y + L * 0.42;
    segs.push({ ax: ox, ay: y, az: 0, bx: mx, by: y + (ey - y) * 0.45, bz: mz, r0: 0.05 * s, r1: 0.03 * s, bark: BIRCH_BARK });
    segs.push({ ax: mx, ay: y + (ey - y) * 0.45, az: mz, bx: ex, by: ey, bz: ez, r0: 0.03 * s, r1: 0.012 * s, bark: BIRCH_BARK });
    const rgb = pick(rnd, BIRCH_LEAF);
    cards.push({ x: ex, y: ey, z: ez, w: 1.15 * s, h: 1.55 * s, yaw: a, pitch: 0.2, leaf: 4, slot: i % 2, rgb });
    cards.push({ x: ex, y: ey + 0.08 * s, z: ez, w: 0.95 * s, h: 1.3 * s, yaw: a + Math.PI / 2, pitch: 0.08, leaf: 4, slot: (i + 1) % 2, rgb: pick(rnd, BIRCH_LEAF) });
    if (age === 'mature') {
      cards.push({ x: mx, y: y + 0.35 * s, z: mz, w: 0.7 * s, h: 0.95 * s, yaw: a + 0.4, pitch: 0.12, leaf: 4, slot: i % 2, rgb });
    }
  }
  return { kind: 'birch', age, height: H, segs, cards };
}

function oak(seed: number, age: TreeAge): TreeRecipe {
  const s = age === 'sapling' ? 0.4 : 1;
  const rnd = rng(seed ^ 0x9e3);
  const H = 7.6 * s;
  const spread = 5.1 * s;
  const segs: Seg[] = [];
  const cards: Card[] = [];
  trunk(segs, age === 'sapling' ? 4 : 6, 0.62, H, 0.48 * s, 0.08 * s, 0.12 * s, OAK_BARK);
  if (age === 'mature') roots(segs, 5, 0.48, 1.45, OAK_BARK, rnd);
  const n = age === 'sapling' ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963 + rnd() * 0.2;
    const t = 0.4 + 0.38 * (i / Math.max(1, n - 1));
    const y = H * t;
    const L = spread * (0.62 + rnd() * 0.28) * (1.08 - t * 0.25);
    const ox = Math.sin(t * 1.6) * 0.12 * s;
    const mx = ox + Math.cos(a) * L * 0.48;
    const mz = Math.sin(a) * L * 0.48;
    const my = y + L * 0.12;
    const ex = ox + Math.cos(a) * L;
    const ez = Math.sin(a) * L;
    const ey = y + L * 0.16;
    segs.push({ ax: ox, ay: y, az: 0, bx: mx, by: my, bz: mz, r0: 0.11 * s, r1: 0.06 * s, bark: OAK_BARK });
    segs.push({ ax: mx, ay: my, az: mz, bx: ex, by: ey, bz: ez, r0: 0.06 * s, r1: 0.02 * s, bark: OAK_BARK });
    const w = (3.05 + rnd() * 0.55) * s;
    const rgb = pick(rnd, OAK_LEAF);
    const leaf = 1 as const;
    cards.push({ x: ex, y: ey, z: ez, w: w * 0.55, h: w * 0.85, yaw: a, pitch: 0.15, leaf, slot: i % 2, rgb });
    cards.push({ x: ex, y: ey + 0.05 * s, z: ez, w: w * 0.48, h: w * 0.72, yaw: a + 1.1, pitch: 0.35, leaf, slot: (i + 1) % 2, rgb: pick(rnd, OAK_LEAF) });
    cards.push({ x: mx, y: my + 0.1 * s, z: mz, w: w * 0.42, h: w * 0.62, yaw: a + 0.4, pitch: 0.1, leaf, slot: i % 2, rgb: pick(rnd, OAK_LEAF) });
  }
  if (age === 'mature') {
    cards.push({ x: 0.1, y: H * 0.8, z: 0, w: 1.3, h: 1.7, yaw: 0.3, pitch: 0.1, leaf: 1, slot: 0, rgb: OAK_LEAF[0]! });
    cards.push({ x: -0.05, y: H * 0.84, z: 0.05, w: 1.15, h: 1.5, yaw: 1.4, pitch: 0.08, leaf: 1, slot: 1, rgb: OAK_LEAF[1]! });
  }
  return { kind: 'oak', age, height: H, segs, cards };
}

function palm(seed: number, age: TreeAge): TreeRecipe {
  const s = age === 'sapling' ? 0.45 : 1;
  const rnd = rng(seed ^ 0xc31);
  const H = 8.9 * s;
  const segs: Seg[] = [];
  const cards: Card[] = [];
  trunk(segs, age === 'sapling' ? 4 : 7, 1, H, 0.26 * s, 0.55 * s, 0.35 * s, PALM_BARK);
  const top = segs[segs.length - 1]!;
  const n = age === 'sapling' ? 6 : 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.05;
    const L = (2.15 + rnd() * 0.45) * s;
    cards.push({
      x: top.bx + Math.cos(a) * L * 0.35,
      y: top.by + 0.15 * s,
      z: top.bz + Math.sin(a) * L * 0.35,
      w: L * 0.95,
      h: 0.55 * s,
      yaw: a,
      pitch: 0.85,
      leaf: 3,
      slot: 0,
      rgb: pick(rnd, PALM_LEAF),
    });
  }
  return { kind: 'palm', age, height: H, segs, cards };
}

/** Lake and coast broadleaf: taller than an oak, narrower, leaves hanging. Cottonwood / alder. */
function alder(seed: number, age: TreeAge): TreeRecipe {
  const s = age === 'sapling' ? 0.42 : 1;
  const rnd = rng(seed ^ 0xa1d);
  const H = 9.4 * s;
  const spread = 2.7 * s;
  const segs: Seg[] = [];
  const cards: Card[] = [];
  trunk(segs, age === 'sapling' ? 4 : 6, 0.72, H, 0.32 * s, 0.2 * s, 0.16 * s, ALDER_BARK);
  if (age === 'mature') roots(segs, 4, 0.32, 0.9, ALDER_BARK, rnd);
  const n = age === 'sapling' ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963 + rnd() * 0.2;
    const t = 0.48 + 0.32 * (i / Math.max(1, n - 1));
    const y = H * t;
    const L = spread * (0.7 + rnd() * 0.25);
    const ox = Math.sin(t * 1.8) * 0.12 * s;
    const ex = ox + Math.cos(a) * L;
    const ez = Math.sin(a) * L;
    const ey = y + L * 0.08;
    segs.push({ ax: ox, ay: y, az: 0, bx: ex, by: ey, bz: ez, r0: 0.06 * s, r1: 0.02 * s, bark: ALDER_BARK });
    const rgb = pick(rnd, BIRCH_LEAF);
    cards.push({ x: ex, y: ey, z: ez, w: 0.7 * s, h: 1.15 * s, yaw: a, pitch: 0.55, leaf: 5, slot: i % 2, rgb });
    cards.push({ x: ex, y: ey - 0.05 * s, z: ez, w: 0.6 * s, h: 1.0 * s, yaw: a + 1.2, pitch: 0.7, leaf: 5, slot: (i + 1) % 2, rgb });
  }
  return { kind: 'alder', age, height: H, segs, cards };
}

export function recipeFor(kind: LookKind, seed = 1, age: TreeAge = 'mature'): TreeRecipe {
  if (kind === 'pine') return pine(seed, age);
  if (kind === 'birch') return birch(seed, age);
  if (kind === 'palm') return palm(seed, age);
  if (kind === 'alder') return alder(seed, age);
  return oak(seed, age);
}

/** `?forest=0` keeps today's blob crowns. */
export function forestOptOut(search: string): boolean {
  return /[?&]forest=0(?:&|$)/.test(search);
}

/**
 * Same software-GL rule as the phone path. `?gpu=1` is the iPhone path even when
 * the test browser is SwiftShader. HeadlessChrome without that flag stays on the old trees.
 */
export function forestSoftware(search: string, renderer: string, ua: string): boolean {
  if (new URLSearchParams(search).has('gpu')) return false;
  return /swiftshader|llvmpipe|software/i.test(renderer) || ua.includes('HeadlessChrome');
}

export function forestLookWanted(
  q: string,
  o: { saver: boolean; soft: boolean; enabled: boolean },
): boolean {
  if (!o.enabled || o.saver || o.soft) return false;
  return q === 'medium' || q === 'high' || q === 'ultra';
}

/**
 * Per-tree colour. `salt` is 0..1 from the world position (stable when the LOD
 * reshuffles instance slots). Lake and coast broadleaf go lighter and yellower
 * (alder / cottonwood). Ridge pines go bluer (spruce). Young is brighter, ancient darker.
 */
export function instanceTint(kind: LookKind, region: string, salt: number): { r: number; g: number; b: number } {
  const u = Math.min(1, Math.max(0, salt));
  let r = 1;
  let g = 1;
  let b = 1;
  if (u < 0.18) {
    r *= 1.1; g *= 1.12; b *= 1.04;
  } else if (u > 0.84) {
    r *= 0.82; g *= 0.84; b *= 0.78;
  } else {
    const j = (u - 0.5) * 0.14;
    r *= 1 + j;
    g *= 1 - j * 0.35;
    b *= 1 + j * 0.25;
  }
  if ((kind === 'oak' || kind === 'alder') && (region === 'lake' || region === 'lighthouse')) {
    r *= 1.14; g *= 1.08; b *= 0.88;
  } else if (kind === 'oak' && region === 'meadow') {
    r *= 1.05; g *= 1.03;
  } else if (kind === 'pine' && region === 'ridge') {
    r *= 0.9; g *= 0.95; b *= 1.14;
  } else if (kind === 'pine' && region === 'forest') {
    g *= 1.05;
  }
  return {
    r: Math.round(r * 1e4) / 1e4,
    g: Math.round(g * 1e4) / 1e4,
    b: Math.round(b * 1e4) / 1e4,
  };
}

export function positionSalt(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export interface DressTree {
  x: number;
  z: number;
  kind: LookKind;
  scale: number;
}

export interface DressItem {
  what: 'log' | 'stump' | 'sapling';
  x: number;
  z: number;
  yaw: number;
  scale: number;
  /** Saplings only: a small conifer at a pine/birch edge, a small oak at a broadleaf edge. */
  sapling: LookKind;
}

export const DRESS_CAPS = { logs: 28, stumps: 20, saplings: 36 } as const;

/**
 * Forest floor and edge, from the trees already placed (WORLD owns positions).
 * Interior of a clump gets a fallen log or a stump. The ragged edge (1–3 neighbours)
 * gets a sapling stepped outward, so the grove feathers instead of ending on a wall
 * of full crowns. Lone meadow trees stay lone. Nothing inside the camp clearing,
 * and nothing far from the camera (`focus`).
 */
export function dressPlan(
  trees: readonly DressTree[],
  opt: { camp: { x: number; z: number }; focus: { x: number; z: number }; caps?: { logs: number; stumps: number; saplings: number } },
): DressItem[] {
  const caps = opt.caps ?? DRESS_CAPS;
  const near = trees.filter((t) => {
    if (Math.hypot(t.x - opt.camp.x, t.z - opt.camp.z) < 16) return false;
    return Math.hypot(t.x - opt.focus.x, t.z - opt.focus.z) < 100;
  });
  const neigh = (i: number): number[] => {
    const t = near[i]!;
    const out: number[] = [];
    for (let j = 0; j < near.length; j++) {
      if (j === i) continue;
      const o = near[j]!;
      if (Math.hypot(t.x - o.x, t.z - o.z) < 14) out.push(j);
    }
    return out;
  };
  const logs: DressItem[] = [];
  const stumps: DressItem[] = [];
  const saplings: DressItem[] = [];
  for (let i = 0; i < near.length; i++) {
    const t = near[i]!;
    const nb = neigh(i);
    const salt = positionSalt(t.x, t.z);
    if (nb.length >= 1 && salt > 0.74) {
      const yaw = salt * Math.PI * 2;
      logs.push({
        what: 'log',
        x: t.x + Math.cos(yaw) * 1.7,
        z: t.z + Math.sin(yaw) * 1.7,
        yaw,
        scale: 0.85 + (salt - 0.74) * 0.8,
        sapling: 'oak',
      });
    } else if (nb.length >= 1 && salt < 0.05) {
      const yaw = salt * 20;
      stumps.push({
        what: 'stump',
        x: t.x + Math.cos(yaw) * 1.15,
        z: t.z + Math.sin(yaw) * 1.15,
        yaw,
        scale: 0.75 + salt * 2,
        sapling: 'oak',
      });
    } else if (nb.length >= 1 && nb.length <= 3 && salt < 0.62) {
      let cx = 0;
      let cz = 0;
      for (const j of nb) {
        cx += near[j]!.x;
        cz += near[j]!.z;
      }
      cx /= nb.length;
      cz /= nb.length;
      let ax = t.x - cx;
      let az = t.z - cz;
      const al = Math.hypot(ax, az) || 1;
      ax /= al;
      az /= al;
      const dist = 3.1 + salt * 1.6;
      const sapling: LookKind = t.kind === 'oak' || t.kind === 'palm' ? 'oak' : 'pine';
      saplings.push({
        what: 'sapling',
        x: t.x + ax * dist,
        z: t.z + az * dist,
        yaw: salt * Math.PI * 2,
        scale: 0.85 + salt * 0.4,
        sapling,
      });
    }
  }
  const byFocus = (a: DressItem, b: DressItem) =>
    Math.hypot(a.x - opt.focus.x, a.z - opt.focus.z) - Math.hypot(b.x - opt.focus.x, b.z - opt.focus.z);
  const spaced = (items: DressItem[], cap: number, min: number): DressItem[] => {
    const out: DressItem[] = [];
    for (const it of items.sort(byFocus)) {
      if (out.length >= cap) break;
      if (Math.hypot(it.x - opt.camp.x, it.z - opt.camp.z) < 16) continue;
      if (out.some((o) => Math.hypot(o.x - it.x, o.z - it.z) < min)) continue;
      out.push(it);
    }
    return out;
  };
  return [...spaced(logs, caps.logs, 4), ...spaced(stumps, caps.stumps, 3.2), ...spaced(saplings, caps.saplings, 2.8)];
}
