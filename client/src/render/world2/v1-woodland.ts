/**
 * WORLD W126 V1-MAP-WOODLAND — the family (v1) world's woods as the map names them (pure: no three.js). The planted v1
 * trees (glb-forest notes them, W122) are read on a GRID_M grid through v1WoodsSeenAt (W125); cells of real wood join
 * into woods (4-neighbour flood fill), small clumps drop out, and the biggest woods get a name from a fixed RU/EN pool
 * in an order chosen by the world's seed (so one family's «Old Wood» stays the Old Wood). Memoised per world and trees
 * version: it is rebuilt only when the forest is placed again.
 */
import type { GameState } from '@shared/types.ts';
import { v1TreesVersion, v1WoodsSeenAt } from './v1-countryside-env.ts';
import { createHeightContext } from '@shared/terrain.ts'; // W134: the trails route on the real ground
import { makePath, v1Paths, type P2, type V1Path } from '@shared/world/v1-paths.ts'; // W134: as the footpaths

export const V1_WOODLAND = {
  /** Sample grid (m) and the square it covers (± half, m). */
  gridM: 12,
  half: 780,
  /** A cell is wood from this seen-woods value (0..1). */
  woodFrom: 0.5,
  /** Woods smaller than this many cells are clumps, not woods (not drawn as a wood). */
  minCells: 6,
  /** At most this many woods are named, each at least nameCells big. */
  names: 4,
  nameCells: 14,
  /** No name on a wood centred this close to the camp (m) or to a village's edge (m). */
  nameCampM: 110,
  nameVillageM: 60,
} as const;

/** The name pool [ru, en]: plain countryside names a child can read. */
export const WOOD_NAMES: readonly (readonly [string, string])[] = [
  ['Старый лес', 'Old Wood'],
  ['Берёзовая роща', 'Birch Grove'],
  ['Дубрава', 'Oak Wood'],
  ['Лисий лес', 'Fox Wood'],
  ['Совиная роща', 'Owl Grove'],
  ['Оленья роща', 'Deer Grove'],
  ['Ореховая роща', 'Hazel Copse'],
  ['Мшистый лес', 'Mossy Wood'],
];

/** W127: a short line per name for the arrival card [ru, en] (same order as WOOD_NAMES). */
export const WOOD_LINES: readonly (readonly [string, string])[] = [
  ['Старые деревья, мох и тишина', 'Old trees, moss and quiet'],
  ['Белые стволы и светлая листва', 'White trunks and bright leaves'],
  ['Широкие кроны и жёлуди под ногами', 'Wide crowns and acorns underfoot'],
  ['Тут живёт рыжая лиса', 'A red fox lives here'],
  ['Днём тихо, ночью ухает сова', 'Quiet by day, an owl hoots at night'],
  ['Олени приходят сюда на рассвете', 'Deer come here at dawn'],
  ['Кусты лещины и спелые орехи', 'Hazel bushes and ripe nuts'],
  ['Мягкий мох и прохладная тень', 'Soft moss and cool shade'],
];

export interface V1Wood {
  /** centroid (m) */
  x: number;
  z: number;
  /** the wood's cells (cell centres, m) and their seen-woods value */
  cells: { x: number; z: number; v: number }[];
  /** name [ru, en] for the biggest woods */
  name: readonly [string, string] | null;
  /** W127: the arrival card's line [ru, en] (named woods) */
  line: readonly [string, string] | null;
  /** W127: a stable id for a named wood ('wood:<English name>'), '' otherwise */
  id: string;
}

const memo = { key: '', woods: [] as V1Wood[], named: new Map<number, V1Wood>() };
const cellIdx = (x: number, z: number): number => {
  const G = V1_WOODLAND.gridM, n = Math.floor((2 * V1_WOODLAND.half) / G);
  const i = Math.floor((x + V1_WOODLAND.half) / G), j = Math.floor((z + V1_WOODLAND.half) / G);
  return i < 0 || j < 0 || i >= n || j >= n ? -1 : i * n + j;
};

/** The woods of this v1 world, biggest first (empty until the forest stands). */
export function v1Woodlands(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): V1Wood[] {
  const key = `${st.seed}|${st.mapId}|${v1TreesVersion()}|${st.villages.map((v) => v.id).join()}`;
  if (memo.key === key) return memo.woods;
  const W = V1_WOODLAND, G = W.gridM;
  const n = Math.floor((2 * W.half) / G);
  const at = (i: number, j: number) => ({ x: -W.half + (i + 0.5) * G, z: -W.half + (j + 0.5) * G });
  const val = new Float32Array(n * n);
  let any = false;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = at(i, j);
    const v = v1WoodsSeenAt(st, p.x, p.z);
    if (v === null) { memo.key = key; memo.woods = []; memo.named = new Map(); return memo.woods; }
    val[i * n + j] = v;
    if (v >= W.woodFrom) any = true;
  }
  const woods: V1Wood[] = [];
  if (any) {
    const seen = new Uint8Array(n * n);
    for (let s = 0; s < n * n; s++) {
      if (seen[s] || val[s]! < W.woodFrom) continue;
      const cells: V1Wood['cells'] = [];
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const q = stack.pop()!;
        const i = Math.floor(q / n), j = q % n;
        cells.push({ ...at(i, j), v: val[q]! });
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= n || b >= n) continue;
          const r = a * n + b;
          if (!seen[r] && val[r]! >= W.woodFrom) { seen[r] = 1; stack.push(r); }
        }
      }
      if (cells.length < W.minCells) continue;
      const x = cells.reduce((a, c) => a + c.x, 0) / cells.length, z = cells.reduce((a, c) => a + c.z, 0) / cells.length;
      woods.push({ x, z, cells, name: null, line: null, id: '' });
    }
  }
  woods.sort((a, b) => b.cells.length - a.cells.length || a.x - b.x);
  // the names in a seed-chosen order (a deterministic shuffle of the pool)
  const order = WOOD_NAMES.map((_, i) => i);
  let h = (st.seed ^ 0x9e3779b9) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  let k = 0;
  // the camp's own rings and a village's trees are not a named wood (their labels are there): the name goes to the next
  const clearOf = (w: V1Wood) =>
    Math.hypot(w.x - st.camp.x, w.z - st.camp.z) >= W.nameCampM && st.villages.every((v) => Math.hypot(w.x - v.center.x, w.z - v.center.z) >= v.radius + W.nameVillageM);
  const named = new Map<number, V1Wood>();
  for (const w of woods) {
    if (k >= W.names || w.cells.length < W.nameCells || !clearOf(w)) continue;
    const o = order[k++]!;
    w.name = WOOD_NAMES[o]!;
    w.line = WOOD_LINES[o]!;
    w.id = `wood:${w.name[1]}`;
    for (const c of w.cells) named.set(cellIdx(c.x, c.z), w);
  }
  memo.key = key;
  memo.woods = woods;
  memo.named = named;
  return woods;
}

/** W127: the named wood the point (x, z) stands in (null: open ground, a clump or an unnamed wood). */
export function v1WoodHere(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>, x: number, z: number): V1Wood | null {
  v1Woodlands(st);
  return memo.named.get(cellIdx(x, z)) ?? null;
}

/** W127: the arrival card of a named wood id, in the region card's shape. */
export function v1WoodCard(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>, id: string): { name: { ru: string; en: string }; ru: string; en: string } | null {
  const w = v1Woodlands(st).find((q) => q.id === id);
  if (!w || !w.name || !w.line) return null;
  // W133: and where its giant stands (W131/W132), by the giant's real kind; none before the forest stands
  const h = v1Hearts.find((q) => q.id === id);
  const g = h ? HEART_SAY.find(([re]) => re.test(h.kind)) : undefined;
  return { name: { ru: w.name[0], en: w.name[1] }, ru: g ? `${w.line[0]}. ${g[1]}` : w.line[0], en: g ? `${w.line[1]}. ${g[2]}` : w.line[1] };
}
/** W133 V1-WOOD-HEART-SIGN: the card's sentence about the giant, per kind [pattern, ru, en] (RU without the wood's gender). */
const HEART_SAY: readonly (readonly [RegExp, string, string])[] = [
  [/CommonTree/i, 'Посреди стоит старый дуб', 'An old oak stands at its heart'],
  [/BirchTree/i, 'Посреди стоит старая берёза', 'An old birch stands at its heart'],
  [/PineTree/i, 'Посреди стоит старая сосна', 'An old pine stands at its heart'],
];

/**
 * W127: the woods this device has already arrived in, per world (localStorage `tf.v1woods.<seed>`; no save change).
 * Safe without a browser (tests): then nothing is remembered.
 */
const knownKey = (seed: number) => `tf.v1woods.${seed}`;
/** W128: bumped when a wood is first marked, so a cached map base redraws with the new ✓. */
let knownVer = 0;
export const v1WoodsKnownVersion = (): number => knownVer;
/** W128 V1-WOODS-FOUND: the map hides the names of woods not yet reached; `?woodsfound=0` = before (every name shown). */
export function v1WoodsFoundOn(): boolean {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('woodsfound') !== '0';
  } catch {
    return true;
  }
}
export function v1WoodKnown(seed: number, id: string): boolean {
  try {
    return typeof localStorage !== 'undefined' && (JSON.parse(localStorage.getItem(knownKey(seed)) ?? '[]') as string[]).includes(id);
  } catch {
    return false;
  }
}
export function markV1WoodKnown(seed: number, id: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const k = knownKey(seed);
    const list = JSON.parse(localStorage.getItem(k) ?? '[]') as string[];
    if (!list.includes(id)) {
      localStorage.setItem(k, JSON.stringify([...list, id]));
      knownVer++;
    }
  } catch {
    /* storage full or blocked: the card simply shows again next time */
  }
}

/** For specs (window.__tfV1Woodland): the named woods, each with an inside spot (its densest cell). */
if (typeof window !== 'undefined')
  (window as unknown as { __tfV1Woodland?: unknown }).__tfV1Woodland = {
    named: (st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>) =>
      v1Woodlands(st).filter((w) => w.id).map((w) => {
        const c = w.cells.reduce((a, b) => (b.v > a.v ? b : a));
        return { id: w.id, name: w.name, x: c.x, z: c.z, cells: w.cells.length };
      }),
    /** W129: the id of the wood the map frames (still to find), or null */
    toFind: (st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>) => v1WoodToFind(st)?.id ?? null,
    /** W131: the giants at the woods' hearts */
    hearts: () => v1Hearts.map((h) => ({ ...h })),
  };

/**
 * W129 V1-WOOD-FRAME: the named wood the family map's default view also frames — the one nearest the camp that this
 * device has not reached yet (W128 shows it as a «?»), with a margin round its label. null once all are found, before
 * the forest stands, or with `?woodframe=0` (before).
 */
export function v1WoodToFind(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): { x: number; z: number; r: number; id: string } | null {
  try {
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('woodframe') === '0') return null;
  } catch {
    /* no location: on */
  }
  let best: V1Wood | null = null;
  let bd = Infinity;
  for (const w of v1Woodlands(st)) {
    if (!w.name || v1WoodKnown(st.seed, w.id)) continue;
    const d = Math.hypot(w.x - st.camp.x, w.z - st.camp.z);
    if (d < bd) { bd = d; best = w; }
  }
  return best ? { x: best.x, z: best.z, r: 60, id: best.id } : null; // a margin: the «?» clear of the map edge and its buttons
}

/**
 * W131 V1-WOOD-HEART: each named wood's landmark — the tree nearest its densest cell grows `factor`× (about its own
 * base, so it stays rooted) and the plants right round it clear, so the wood has an old giant to walk to and see from
 * afar. Runs once in glb-forest after the v1 trees are placed and before their meshes are built (the colliders follow).
 * Works on bare matrix elements (column-major 4×4, as three.js stores them), so it needs no three here.
 * `?woodheart=0` = before.
 */
export const V1_HEART = { factor: 1.8, findM: 14, clearM: 5 } as const;
type Mat = { elements: number[] | Float32Array };
/** For specs (window.__tfV1Woodland.hearts): the giants planted by the last forest build. */
export const v1Hearts: { id: string; x: number; z: number; scale: number; cleared: number; kind: string }[] = [];

export function v1WoodHeartsOn(): boolean {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('woodheart') !== '0';
  } catch {
    return true;
  }
}

/**
 * W132 V1-WOOD-KIND: the giant is of the wood's own kind (a template-url pattern per English name). The broadleaf «oak»
 * is the forest's CommonTree (LEAD's art pass draws it as its oak), loaded for the v1 forest only to stand as these
 * giants; birch and pine are the v1 forest's own. `?woodkind=0` = W131 (the nearest tree of any kind).
 */
export const V1_HEART_KIND: Record<string, RegExp> = {
  'Old Wood': /CommonTree/i,
  'Oak Wood': /CommonTree/i,
  'Hazel Copse': /CommonTree/i,
  'Birch Grove': /BirchTree/i,
  'Deer Grove': /BirchTree/i,
  'Fox Wood': /PineTree/i,
  'Owl Grove': /PineTree/i,
  'Mossy Wood': /PineTree/i,
};
/** The broadleaf template glb-forest loads for the oak giants (never scattered: weight 0). */
export const V1_HEART_OAK = 'CommonTree_1.glb';
export function v1WoodKindOn(): boolean {
  try {
    return v1WoodHeartsOn() && (typeof location === 'undefined' || new URLSearchParams(location.search).get('woodkind') !== '0');
  } catch {
    return true;
  }
}

export function v1WoodHearts(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>, buckets: Map<string, Mat[]>): void {
  v1Hearts.length = 0;
  if (!v1WoodHeartsOn()) return;
  const tree = (url: string) => !/Plant|Bush|Rock/i.test(url);
  for (const w of v1Woodlands(st)) {
    if (!w.id || !w.cells.length) continue;
    const c = w.cells.reduce((a, b) => (b.v > a.v ? b : a));
    // W132: the wood's own kind first (the nearest of it), else the nearest tree of any kind
    const kind = v1WoodKindOn() ? V1_HEART_KIND[w.name![1]] : undefined;
    const kindUrl = kind ? [...buckets.keys()].find((u) => kind.test(u)) : undefined;
    const nearest = (ok: (url: string) => boolean) => {
      let b: { m: Mat; d: number; url: string } | null = null;
      for (const [url, mats] of buckets) {
        if (!tree(url) || !ok(url)) continue;
        for (const m of mats) {
          const d = Math.hypot(m.elements[12]! - c.x, m.elements[14]! - c.z);
          if (d < V1_HEART.findM && (!b || d < b.d)) b = { m, d, url };
        }
      }
      return b;
    };
    const best = (kindUrl ? nearest((u) => u === kindUrl) : null) ?? nearest(() => true);
    if (!best) continue;
    // a kind with no tree of its own here (the oak, never scattered): the nearest tree becomes one, where it stood
    if (kindUrl && best.url !== kindUrl) {
      const from = buckets.get(best.url)!;
      from.splice(from.indexOf(best.m), 1);
      buckets.get(kindUrl)!.push(best.m);
      best.url = kindUrl;
    }
    const e = best.m.elements, hx = e[12]!, hz = e[14]!;
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i]! *= V1_HEART.factor;
    let cleared = 0;
    for (const mats of buckets.values()) {
      for (let i = mats.length - 1; i >= 0; i--) {
        const m = mats[i]!;
        if (m === best.m) continue;
        if (Math.hypot(m.elements[12]! - hx, m.elements[14]! - hz) < V1_HEART.clearM) { mats.splice(i, 1); cleared++; }
      }
    }
    v1Hearts.push({ id: w.id, x: hx, z: hz, scale: Math.hypot(e[0]!, e[1]!, e[2]!), cleared, kind: best.url.split('/').pop()! });
  }
}

/**
 * W134 V1-WOOD-TRAILS: a narrow trodden trail into each named wood — from the nearest footpath, village edge or the
 * camp to just short of its giant (W131), routed, swayed and smoothed as the footpaths (shared makePath). Client-only:
 * the shared footpaths the wayfarers walk stay as they are. Needs the giants (the forest built). `?woodtrails=0` = before.
 */
export const V1_TRAILS = { width: 0.9, stopM: 3.5, minM: 25, campGapM: 6, villageIn: 0.9 } as const;
export function v1WoodTrailsOn(): boolean {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('woodtrails') !== '0';
  } catch {
    return true;
  }
}
const trailMemo: { key: string; trails: V1Path[] } = { key: '', trails: [] };
export function v1WoodTrails(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): V1Path[] {
  if (!v1WoodTrailsOn() || !v1Hearts.length) return [];
  const key = `${st.seed}|${st.mapId}|${v1Hearts.map((h) => `${h.id}@${Math.round(h.x)},${Math.round(h.z)}`).join(';')}|${st.villages.map((v) => v.id).join()}`;
  if (trailMemo.key === key) return trailMemo.trails;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const samples = v1Paths(c, st.seed, villages).flatMap((p) => p.pts.filter((_, i) => i % 3 === 0));
  const out: V1Path[] = [];
  const toward = (o: P2, h: P2, gap: number): P2 => {
    const d = Math.hypot(h.x - o.x, h.z - o.z) || 1;
    return { x: o.x + ((h.x - o.x) / d) * gap, z: o.z + ((h.z - o.z) / d) * gap };
  };
  const startsFor = (h: P2): P2[] => [toward(st.camp, h, V1_TRAILS.campGapM), ...villages.map((v) => toward(v, h, v.r * V1_TRAILS.villageIn)), ...samples];
  const nearest = (h: P2): { a: P2; d: number } => {
    let a: P2 = st.camp, d = Infinity;
    for (const q of startsFor(h)) {
      const e = Math.hypot(q.x - h.x, q.z - h.z);
      if (e < d) { d = e; a = q; }
    }
    return { a, d };
  };
  // nearest woods first; each trail made becomes a start for the next, so far woods branch off a trail (a network,
  // not two trails side by side out of one village)
  const todo = [...v1Hearts].sort((p, q) => nearest(p).d - nearest(q).d);
  let k = 0;
  for (const h of todo) {
    const { a, d } = nearest(h);
    if (d < V1_TRAILS.minM) continue; // a footpath or trail already runs by it
    const b = { x: h.x + ((a.x - h.x) / d) * V1_TRAILS.stopM, z: h.z + ((a.z - h.z) / d) * V1_TRAILS.stopM };
    const p = makePath(c, `trail-${h.id}`, a, b, V1_TRAILS.width, st.seed, 200 + k++);
    if (!p) continue;
    out.push(p);
    samples.push(...p.pts.filter((_, i) => i % 3 === 0));
  }
  trailMemo.key = key;
  trailMemo.trails = out;
  return out;
}

/**
 * W135 V1-TRAIL-SIGNS: a signpost where each wood trail (W134) leaves the footpath / village — beside the trail's
 * first metres (sideM off its middle), its board pointing along the trail (dir), the wood's name [ru, en] on it.
 */
export const V1_TRAIL_SIGN = { sideM: 1.4, aheadM: 10 } as const;
export interface V1TrailSign { id: string; name: readonly [string, string]; x: number; z: number; dir: P2 }
export function v1TrailSigns(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): V1TrailSign[] {
  const named = new Map(v1Woodlands(st).filter((w) => w.id && w.name).map((w) => [`trail-${w.id}`, w]));
  const out: V1TrailSign[] = [];
  for (const t of v1WoodTrails(st)) {
    const w = named.get(t.id);
    if (!w || t.pts.length < 2) continue;
    const a = t.pts[0]!;
    let b = t.pts[t.pts.length - 1]!;
    let s = 0;
    for (let i = 1; i < t.pts.length; i++) {
      s += Math.hypot(t.pts[i]!.x - t.pts[i - 1]!.x, t.pts[i]!.z - t.pts[i - 1]!.z);
      if (s >= V1_TRAIL_SIGN.aheadM) { b = t.pts[i]!; break; }
    }
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    // on the trail's right hand (seen walking in), off its trodden middle
    out.push({ id: w.id, name: w.name!, x: a.x - dz * V1_TRAIL_SIGN.sideM, z: a.z + dx * V1_TRAIL_SIGN.sideM, dir: { x: dx, z: dz } });
  }
  return out;
}

/**
 * W139 V1-WOOD-EDGE — a forest edge (a mantle) round each named wood: where a wood meets the meadow, real woods grow a
 * band of shrubs, low plants and young trees, not bare trunks on grass. Along each named wood's border cells (a wood cell
 * with open ground beside it) a few plants stand in the cell's outer part and just past it, facing out; denser on the sunny
 * (south, +z) side; the young trees are of the wood's own kind (V1_HEART_KIND). Kept off the footpaths, the wood trails, the
 * camp and the villages. Pure; glb-forest adds them to its existing instance buckets (no new draw calls), checking the
 * ground there as for any tree. `?woodedge=0` off.
 */
export const V1_EDGE = {
  /** plants per border cell (side facing open ground), by quality; ×1.5 on the sunny side */
  perCell: { low: 2, medium: 3, high: 4 } as Record<string, number>,
  /** from the cell centre outward (× gridM): the band's inner and outer reach */
  inner: 0.2,
  outer: 0.75,
  /** a share of the spots left open (gaps in the band) */
  gap: 0.15,
  /** mix: bushes, low plants, the rest young trees */
  bush: 0.55,
  plant: 0.2,
  /** scales */
  bushS: [0.75, 1.3] as const,
  plantS: [0.8, 1.2] as const,
  youngS: [0.45, 0.72] as const,
  /** keep clear of the footpath / trail middle (m beyond its half width), the camp (m) and a village's edge (m) */
  pathM: 1.6,
  campM: 26,
  villageM: 8,
} as const;

export interface V1EdgePlant { x: number; z: number; s: number; rot: number; want: RegExp; wood: string }

export function v1WoodEdgeOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]woodedge=0/.test(location.search));
}

const edgeMemo: { key: string; plants: V1EdgePlant[] } = { key: '', plants: [] };

export function v1WoodEdge(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'> & { quality?: string }): V1EdgePlant[] {
  if (!v1WoodEdgeOn()) return [];
  const woods = v1Woodlands(st).filter((w) => w.id);
  const trails = v1WoodTrails(st);
  const q = st.quality ?? 'medium';
  const key = `${st.seed}|${st.mapId}|${v1TreesVersion()}|${woods.map((w) => w.id).join()}|${trails.map((t) => t.id).join()}|${q}`;
  if (edgeMemo.key === key) return edgeMemo.plants;
  const E = V1_EDGE, G = V1_WOODLAND.gridM;
  const per = E.perCell[q] ?? E.perCell.medium!;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const ways = [...v1Paths(c, st.seed, villages), ...trails];
  const clear = (x: number, z: number) => {
    if (Math.hypot(x - st.camp.x, z - st.camp.z) < E.campM) return false;
    if (st.villages.some((v) => Math.hypot(x - v.center.x, z - v.center.z) < v.radius + E.villageM)) return false;
    for (const p of ways) {
      const half = p.width / 2 + E.pathM;
      for (let i = 1; i < p.pts.length; i++) {
        const a = p.pts[i - 1]!, b = p.pts[i]!;
        if (Math.min(a.x, b.x) - half > x || Math.max(a.x, b.x) + half < x || Math.min(a.z, b.z) - half > z || Math.max(a.z, b.z) + half < z) continue;
        const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)) : 0;
        if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < half) return false;
      }
    }
    return true;
  };
  // a small seeded generator per wood (stable whatever the other woods do)
  const rng = (s: string) => {
    let h = 2166136261 ^ st.seed;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return () => {
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0x297a2d39) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
  };
  const out: V1EdgePlant[] = [];
  for (const w of woods) {
    const r = rng(w.id);
    const own = new Set(w.cells.map((q) => `${Math.round(q.x / G)},${Math.round(q.z / G)}`));
    const young = V1_HEART_KIND[w.name![1]] ?? /BirchTree/i;
    for (const cell of w.cells) {
      const ci = Math.round(cell.x / G), cj = Math.round(cell.z / G);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (own.has(`${ci + di},${cj + dj}`)) continue; // that side is wood too
        // the open side: plants along it, in the cell's outer part and a little past it
        const n = Math.round(per * (dj > 0 ? 1.5 : 1)); // +z: the sunny side
        const shift = (r() - 0.4) * 0.4; // this side's band bulges out or in a little: a ragged edge, not a hedge along the grid
        for (let k = 0; k < n; k++) {
          const along = (k + 0.5) / n - 0.5 + (r() - 0.5) * (1.6 / n);
          const out_ = Math.max(0.05, E.inner + r() * (E.outer - E.inner) + shift);
          if (r() < E.gap) continue; // and a few gaps
          const x = cell.x + (di * out_ + (di === 0 ? along : 0)) * G, z = cell.z + (dj * out_ + (dj === 0 ? along : 0)) * G;
          const roll = r(), s0 = r(), rot = r() * Math.PI * 2;
          if (!clear(x, z)) continue;
          const [want, sr] = roll < E.bush ? [/Bush_1/i, E.bushS] : roll < E.bush + E.plant ? [/Plant_2/i, E.plantS] : [young, E.youngS];
          out.push({ x, z, s: sr[0] + s0 * (sr[1] - sr[0]), rot, want, wood: w.id });
        }
      }
    }
  }
  edgeMemo.key = key;
  edgeMemo.plants = out;
  return out;
}
