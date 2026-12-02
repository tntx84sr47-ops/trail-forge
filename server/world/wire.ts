/* Compact network form of a StateDiff (protocol v2). Owner: Claude.
   Paths are '/'-joined strings, floats are rounded to 2 decimals — roughly 5x smaller than the raw diff. */
import { applyStateDiff, type Json, type StateDiff } from '../../shared/index.ts';

export interface WireDiff {
  from: number;
  to: number;
  /** [path, value] pairs. Empty path '' replaces the whole state. */
  set: [string, Json][];
  del: string[];
}

export const round3 = (v: Json): Json => {
  if (typeof v === 'number') return Number.isInteger(v) ? v : Math.round(v * 100) / 100;
  if (Array.isArray(v)) return v.map(round3);
  if (v && typeof v === 'object') {
    const o: { [k: string]: Json } = {};
    for (const k of Object.keys(v)) o[k] = round3((v as { [k: string]: Json })[k]!);
    return o;
  }
  return v;
};

/** Returns null when the diff is "full" (caller must send a full snapshot instead). */
export function toWire(d: StateDiff): WireDiff | null {
  if (d.full) return null;
  return {
    from: d.from,
    to: d.to,
    set: (d.set ?? []).map((x) => [x.path.join('/'), round3(x.value)] as [string, Json]),
    del: (d.del ?? []).map((p) => p.join('/')),
  };
}

export function applyWire(base: Json, w: WireDiff): Json {
  return applyStateDiff(base, {
    from: w.from,
    to: w.to,
    full: false,
    set: w.set.map(([p, value]) => ({ path: p === '' ? [] : p.split('/'), value })),
    del: w.del.map((p) => p.split('/')),
  });
}
