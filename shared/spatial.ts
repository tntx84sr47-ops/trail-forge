/**
 * T-36 W9 — uniform grid hash for points in the world plane (entities, resources, animals).
 *
 * Build once per frame (`clear` + `insert`) or keep it and `move` items; `query` visits every item whose cell
 * overlaps the circle and passes the exact distance test, with no allocation (callback or caller-owned out array).
 * Cells are keyed by integer pairs packed in a number, so any world size works. Deterministic visiting order: items
 * come out in cell order (row by row) and, inside a cell, in insertion order.
 */
export interface SpatialItem {
  x: number;
  z: number;
}

export class SpatialGrid<T extends SpatialItem> {
  readonly cell: number;
  private cells = new Map<number, T[]>();
  private where = new Map<T, number>();
  private pool: T[][] = [];

  constructor(cell = 32) {
    if (!(cell > 0)) throw new Error('SpatialGrid: cell must be > 0');
    this.cell = cell;
  }

  /** Cell key of integer cell coordinates (±2^20 cells each way). */
  private static key(ix: number, iz: number): number {
    return (ix + 1048576) * 2097152 + (iz + 1048576);
  }
  private keyOf(x: number, z: number): number {
    return SpatialGrid.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
  }

  get size(): number {
    return this.where.size;
  }

  clear(): void {
    for (const arr of this.cells.values()) {
      arr.length = 0;
      this.pool.push(arr);
    }
    this.cells.clear();
    this.where.clear();
  }

  insert(item: T): void {
    if (this.where.has(item)) this.remove(item);
    const k = this.keyOf(item.x, item.z);
    let arr = this.cells.get(k);
    if (!arr) {
      arr = this.pool.pop() ?? [];
      this.cells.set(k, arr);
    }
    arr.push(item);
    this.where.set(item, k);
  }

  remove(item: T): boolean {
    const k = this.where.get(item);
    if (k == null) return false;
    const arr = this.cells.get(k)!;
    const i = arr.indexOf(item);
    if (i >= 0) arr.splice(i, 1);
    if (!arr.length) {
      this.cells.delete(k);
      this.pool.push(arr);
    }
    this.where.delete(item);
    return true;
  }

  /** Re-file an item after its x/z changed (cheap when it stayed in its cell). */
  move(item: T): void {
    const k = this.where.get(item);
    if (k === this.keyOf(item.x, item.z)) return;
    this.insert(item);
  }

  /** Visit items within `r` of (x, z). Return `false` from the callback to stop early. */
  query(x: number, z: number, r: number, visit: (item: T, d2: number) => void | boolean): void {
    const c = this.cell;
    const r2 = r * r;
    const x0 = Math.floor((x - r) / c);
    const x1 = Math.floor((x + r) / c);
    const z0 = Math.floor((z - r) / c);
    const z1 = Math.floor((z + r) / c);
    for (let iz = z0; iz <= z1; iz++)
      for (let ix = x0; ix <= x1; ix++) {
        const arr = this.cells.get(SpatialGrid.key(ix, iz));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const it = arr[k]!;
          const dx = it.x - x;
          const dz = it.z - z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= r2 && visit(it, d2) === false) return;
        }
      }
  }

  /** Items within `r` of (x, z) into `out` (cleared first); returns `out`. */
  within(x: number, z: number, r: number, out: T[] = []): T[] {
    out.length = 0;
    this.query(x, z, r, (it) => {
      out.push(it);
    });
    return out;
  }

  /** Nearest item within `r` that passes `ok`, or null. */
  nearest(x: number, z: number, r: number, ok?: (item: T) => boolean): T | null {
    let best: T | null = null;
    let bestD = Infinity;
    this.query(x, z, r, (it, d2) => {
      if (d2 < bestD && (!ok || ok(it))) {
        bestD = d2;
        best = it;
      }
    });
    return best;
  }
}
