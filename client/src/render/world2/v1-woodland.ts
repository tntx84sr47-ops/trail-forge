/**
 * WORLD W126 V1-MAP-WOODLAND — the family (v1) world's woods as the map names them (pure: no three.js). The planted v1
 * trees (glb-forest notes them, W122) are read on a GRID_M grid through v1WoodsSeenAt (W125); cells of real wood join
 * into woods (4-neighbour flood fill), small clumps drop out, and the biggest woods get a name from a fixed RU/EN pool
 * in an order chosen by the world's seed (so one family's «Old Wood» stays the Old Wood). Memoised per world and trees
 * version: it is rebuilt only when the forest is placed again.
 */
import type { GameState } from '@shared/types.ts';
import { v1TreesVersion, v1WoodsSeenAt } from './v1-countryside-env.ts';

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

export interface V1Wood {
  /** centroid (m) */
  x: number;
  z: number;
  /** the wood's cells (cell centres, m) and their seen-woods value */
  cells: { x: number; z: number; v: number }[];
  /** name [ru, en] for the biggest woods */
  name: readonly [string, string] | null;
}

const memo = { key: '', woods: [] as V1Wood[] };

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
    if (v === null) { memo.key = key; memo.woods = []; return memo.woods; }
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
      woods.push({ x, z, cells, name: null });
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
  for (const w of woods) if (k < W.names && w.cells.length >= W.nameCells && clearOf(w)) w.name = WOOD_NAMES[order[k++]!]!;
  memo.key = key;
  memo.woods = woods;
  return woods;
}
