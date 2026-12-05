/**
 * ITEMS audit B: change signatures for panels that are checked EVERY frame (open bag, items overlays, market/exchange).
 * Before, each check built a JSON string of the whole bag / market (tens of KB of garbage per frame at 60 fps). Now a 32-bit
 * FNV-1a hash is folded straight over the values: no arrays, no strings, no objects are allocated (for…in and charCodeAt do not
 * allocate). A collision only means one skipped redraw, and the next change redraws anyway.
 * Pure, no DOM and no imports, so root tests can load it.
 */
const P = 16777619;
export const HASH0 = 2166136261;

const mixInt = (h: number, n: number): number => Math.imul(h ^ (n | 0), P) >>> 0;

/** Fold any JSON-like value into the hash (numbers to 1/1024, strings by char, arrays in order, objects by own keys). */
export function hashInto(h: number, v: unknown): number {
  switch (typeof v) {
    case 'undefined':
      return mixInt(h, 0x75);
    case 'boolean':
      return mixInt(h, v ? 0x74 : 0x66);
    case 'number': {
      if (Number.isInteger(v) && Math.abs(v) < 2 ** 31) return mixInt(mixInt(h, 0x6e), v);
      const f = Number.isFinite(v) ? Math.round(v * 1024) : 0x7fffffff;
      return mixInt(mixInt(mixInt(h, 0x64), f % 2 ** 31), Math.floor(f / 2 ** 31));
    }
    case 'string': {
      h = mixInt(h, 0x73);
      for (let i = 0; i < v.length; i++) h = mixInt(h, v.charCodeAt(i));
      return mixInt(h, v.length);
    }
    case 'object': {
      if (v === null) return mixInt(h, 0x6c);
      if (Array.isArray(v)) {
        h = mixInt(h, 0x5b);
        for (let i = 0; i < v.length; i++) h = hashInto(h, v[i]);
        return mixInt(h, v.length);
      }
      h = mixInt(h, 0x7b);
      const o = v as Record<string, unknown>;
      for (const k in o) {
        if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
        h = hashInto(h, k);
        h = hashInto(h, o[k]);
      }
      return mixInt(h, 0x7d);
    }
    default:
      return h;
  }
}

type Row = { id: string; qty: number; g?: number; dur?: number; uid?: string; sg?: string; eq?: number };
/** Bag rows: only what a cell or card shows (id, qty, grade, condition, uid, variant, held flag). */
export function hashRows(h: number, rows: readonly Row[]): number {
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    h = hashInto(h, r.id);
    h = hashInto(h, r.qty);
    h = hashInto(h, r.g);
    h = hashInto(h, r.dur);
    h = hashInto(h, r.uid);
    h = hashInto(h, r.sg);
    h = hashInto(h, r.eq);
  }
  return mixInt(h, rows.length);
}
