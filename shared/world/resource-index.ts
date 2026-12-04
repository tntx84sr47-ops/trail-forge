/**
 * T-36 W9b — near-resource lookups without scanning every node (v2 has ~1300+ resource nodes).
 *
 * `nearResources(arr, x, z, r)` returns the nodes of `arr` that may lie within `r` of (x, z): every node within r is
 * included (whole grid cells are taken), and the result keeps the ARRAY ORDER, so a caller that loops over it with
 * the same distance test and the same "first best wins" rule gets exactly the result of looping over `arr` itself.
 *
 * The index is cached per array and rebuilt when the array object or its length changes. That is exact for how the
 * game changes `state.resources`: nodes are added with push (length changes), removed with filter or replaced with a
 * new array (new object), and a node's x/z never changes after it is created (hp / respawn / y change, they are not
 * indexed). tests/world2-w9b-index.test.ts checks equality with the full scan.
 */
export interface XZ {
  x: number;
  z: number;
}

const CELL = 16;
const EMPTY: readonly never[] = Object.freeze([]) as readonly never[];

interface Index {
  len: number;
  cells: Map<number, number[]>;
}
const cache = new WeakMap<readonly XZ[], Index>();

const key = (cx: number, cz: number) => (cx + 32768) * 65536 + (cz + 32768);

function indexOf(arr: readonly XZ[]): Index {
  let ix = cache.get(arr);
  if (ix && ix.len === arr.length) return ix;
  const cells = new Map<number, number[]>();
  for (let i = 0; i < arr.length; i++) {
    const n = arr[i]!;
    const k = key(Math.floor(n.x / CELL), Math.floor(n.z / CELL));
    let c = cells.get(k);
    if (!c) cells.set(k, (c = []));
    c.push(i);
  }
  ix = { len: arr.length, cells };
  cache.set(arr, ix);
  return ix;
}

/** Candidates within r of (x, z), in array order (a superset of the nodes within r; callers keep their distance test). */
export function nearResources<T extends XZ>(arr: readonly T[], x: number, z: number, r: number): readonly T[] {
  if (arr.length < 64) return arr; // small worlds (v1): the plain array is as fast
  const ix = indexOf(arr);
  const x0 = Math.floor((x - r) / CELL);
  const x1 = Math.floor((x + r) / CELL);
  const z0 = Math.floor((z - r) / CELL);
  const z1 = Math.floor((z + r) / CELL);
  let hits: number[] | null = null;
  for (let cx = x0; cx <= x1; cx++)
    for (let cz = z0; cz <= z1; cz++) {
      const c = ix.cells.get(key(cx, cz));
      if (c) (hits ??= []).push(...c);
    }
  if (!hits) return EMPTY;
  hits.sort((a, b) => a - b);
  const out: T[] = new Array(hits.length);
  for (let i = 0; i < hits.length; i++) out[i] = arr[hits[i]!]!;
  return out;
}
