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

const COARSE_LISTS = ['animals', 'npcs', 'caravans'];
const COARSE_KEYS = new Set(['x', 'y', 'z', 'yaw']);
const round1 = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10);

/** World state as it goes on the wire: 2 decimals everywhere, 10 cm / 0.1 rad for the crowd of animals, villagers and caravans
    (they are interpolated on the phone; this alone saves about a third of the traffic per player). */
export const roundWire = (state: Json): Json => {
  const out = round3(state) as { [k: string]: Json };
  for (const name of COARSE_LISTS) {
    const list = out[name];
    if (!Array.isArray(list)) continue;
    out[name] = list.map((e) => {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return e;
      const o: { [k: string]: Json } = { ...e };
      for (const k of COARSE_KEYS) if (typeof o[k] === 'number') o[k] = round1(o[k] as number);
      return o;
    });
  }
  return out;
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

// ── B1 stage 2b C3: compact combat section ────────────────────────────────────────────────────
/** Boss mechanic memory keys a client needs besides station arrays (everything else is server bookkeeping). */
const BOSS_MEM_KEEP = new Set(['air', 'held', 'given', 'lights']);
const r1 = (v: Json | undefined): Json => (typeof v === 'number' ? round1(v) : (v ?? null));
const pickNum = (o: { [k: string]: Json }, keys: string[], round: (v: Json | undefined) => Json, out: { [k: string]: Json }) => {
  for (const k of keys) if (o[k] !== undefined) out[k] = round(o[k]);
};

/**
 * The combat part of the world as it goes on the wire: only what clients draw. Server-only fields (RNG, sequence,
 * timers inside a mode, aim, home of mobs, tactic memory, swing cooldowns, arena records) never leave the server,
 * positions are 10 cm / 0.1 rad (the client interpolates), bars are whole points. Before this, every mob and boss
 * sent its mode timer `t` every tick.
 */
export function combatWire(c: Json | undefined): Json | undefined {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return c;
  const src = c as { [k: string]: Json };
  const out: { [k: string]: Json } = {};
  if (src.hc === 1) out.hc = 1; // B1 K7: Hardcore room (the client's `parental` is per phone, so the rules ride here)
  const int = (v: Json | undefined): Json => (typeof v === 'number' ? Math.round(v) : (v ?? null));
  const mobs = Array.isArray(src.mobs) ? (src.mobs as { [k: string]: Json }[]) : [];
  out.mobs = mobs.map((m) => {
    const o: { [k: string]: Json } = { uid: m.uid!, id: m.id!, mode: m.mode! };
    pickNum(m, ['x', 'y', 'z', 'yaw'], r1, o);
    pickNum(m, ['bar', 'barMax'], int, o);
    const k = m.k as { [k: string]: Json } | undefined;
    if (k && typeof k.loot === 'string') o.k = { loot: k.loot };
    if (m.wt) o.wt = 1; // C-B1e: waiting its turn (drawn as a pacing stance)
    if (typeof m.tl === 'number') o.tl = m.tl; // S-2b06733: a first-fight wind-up is slower (the phone times the pose by it)
    return o;
  });
  const bosses = Array.isArray(src.bosses) ? (src.bosses as { [k: string]: Json }[]) : null;
  if (bosses)
    out.bosses = bosses.map((b) => {
      const o: { [k: string]: Json } = { uid: b.uid!, id: b.id!, mode: b.mode!, phase: b.phase! };
      pickNum(b, ['x', 'y', 'z', 'yaw'], r1, o);
      pickNum(b, ['bar', 'barMax'], int, o);
      if (b.home) o.home = b.home;
      if (b.tier !== undefined) o.tier = b.tier;
      if (b.nets !== undefined) o.nets = b.nets;
      if (b.tw) o.tw = b.tw; // CQ4-7 rematch twist (the phone names it)
      const m = b.m as { [k: string]: Json } | undefined;
      if (m) {
        const mm: { [k: string]: Json } = {};
        for (const [key, v] of Object.entries(m)) if (Array.isArray(v) || BOSS_MEM_KEEP.has(key)) mm[key] = v;
        o.m = mm;
      }
      return o;
    });
  if (src.rest) out.rest = src.rest;
  if (src.tired && typeof src.tired === 'object') {
    const t: { [k: string]: Json } = {};
    for (const [k, v] of Object.entries(src.tired as { [k: string]: Json })) t[k] = int(v);
    out.tired = t;
  }
  if (Array.isArray(src.webs)) out.webs = (src.webs as { [k: string]: Json }[]).map((w) => ({ x: w.x!, z: w.z!, kind: w.kind!, t: int(w.t) }));
  if (src.nests && typeof src.nests === 'object') {
    const n: { [k: string]: Json } = {};
    for (const [k, v] of Object.entries(src.nests as { [k: string]: { [k: string]: Json } })) n[k] = { b: r1(v.b) };
    out.nests = n;
  }
  // K4: dungeon runs — what the client draws (door, current room, station charge); owed/paid stay on the server.
  if (src.dungeons && typeof src.dungeons === 'object') {
    const d: { [k: string]: Json } = {};
    for (const [k, v] of Object.entries(src.dungeons as { [k: string]: { [k: string]: Json } }))
      d[k] = { room: v.room!, cp: v.cp!, run: !!v.run, wins: v.wins!, st: Array.isArray(v.st) ? (v.st as Json[]).map(r1) : [] };
    out.dungeons = d;
  }
  return out;
}
