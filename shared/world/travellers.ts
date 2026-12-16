/**
 * WQ4 A3 — road travellers (follow-up of WQ4 A2 roadside sights). A few wayfarers walk the v2 roads between villages,
 * keeping to the right-hand verge. On the way they stop at the roadside sights: a drink at a spring, a sit-down on a
 * bench. At the far village they rest a while, then walk back. Their whole day is a pure function of the terrain model
 * and the world clock (state.simTime). So every client works out the same picture, nothing is saved, and old saves are
 * untouched. They are scenery: not attackable, not in any combat or quest list.
 * W107 V1-WAYFARERS: the family's v1 world has no roads but has footpaths (W106 v1-paths.ts): a few villagers walk those
 * (village to village, and a visit to the camp edge), keeping just right of the trodden middle (v1TravellerPlans).
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { hash01 } from './geom.ts';
import { roadsideSights, sightsOf, type RoadsideSight } from './roadside.ts';
import { v1Paths, type V1Village } from './v1-paths.ts';
import { v1Sights } from './v1-wayside.ts'; // W108: wayfarers stop at the wayside sights

export const TRAVEL = {
  /** At most this many travellers per world. */
  max: 6,
  /** Shortest village-to-village road worth a traveller (m). */
  minLen: 150,
  /** Walking speed (m/s): an unhurried walker. */
  speed: 1.2,
  /** Keep this far right of the road centre line (m). */
  side: 1.1,
  /** A sight this close to the route is visited (m). */
  stopR: 14,
  /** Seconds spent drinking at a spring, sitting on a bench, resting in the far village. */
  drinkS: 12,
  sitS: 25,
  townS: 40,
} as const;

/** W107: the v1 footpath wayfarers. Fewer and slower (a stroll between neighbours), close to the path middle (1.5 m wide). */
export const TRAVEL_V1 = {
  max: 5,
  /** Shortest footpath worth a walker (m). */
  minLen: 35,
  side: 0.38,
  /** Rest at the far end (s): a chat in the neighbour village, a look round the family's camp. */
  townS: 30,
  campS: 18,
} as const;

export type TravellerClip = 'walk' | 'idle' | 'sit';

interface Seg {
  /** Start time within the cycle (s) and duration. */
  t0: number;
  dur: number;
  /** Walk from (ax,az) to (bx,bz), or stay at a with clip and yaw. */
  ax: number;
  az: number;
  bx: number;
  bz: number;
  clip: TravellerClip;
  yaw?: number;
  at?: string;
}

export interface TravellerPlan {
  id: string;
  /** Look of the figure (client): palette index, gender, elder. */
  palette: number;
  gender: 'm' | 'f';
  elder: boolean;
  from: string;
  to: string;
  /** Route length one way (m) and the full cycle (s). */
  length: number;
  cycle: number;
  /** Clock offset so travellers are spread along their roads. */
  phase: number;
  segs: Seg[];
}

export interface TravellerPose {
  id: string;
  x: number;
  z: number;
  yaw: number;
  clip: TravellerClip;
  /** The sight or village they are stopped at (null = walking). */
  at: string | null;
  /** Extra height above the ground (0: the villager sit pose already sits at bench height). */
  lift: number;
}

const cache = new WeakMap<object, TravellerPlan[]>();

/** Local point (lx, lz) of a sight's frame, in world space. Same frame as the roadside mesh (rotation.y = yaw). */
function local(s: RoadsideSight, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return { x: s.x + lx * c + lz * n, z: s.z - lx * n + lz * c };
}

/** Where a traveller stands or sits at a sight, and the way they face. */
export function sightSpot(s: RoadsideSight): { x: number; z: number; yaw: number; clip: TravellerClip; lift: number } {
  if (s.kind === 'bench') {
    // on the seat (side group at local (1.3, -0.4)), facing the road
    const p = local(s, 1.3, -0.4);
    return { ...p, yaw: s.yaw, clip: 'sit', lift: 0 }; // the sit pose already drops the hips to seat height
  }
  // road side of the basin, facing it
  const p = local(s, 1.3, 0.55);
  return { ...p, yaw: s.yaw + Math.PI, clip: 'idle', lift: 0 };
}

/** The travellers of this world (v2 only), cached per terrain. */
export function travellerPlans(c: HeightContext): TravellerPlan[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: TravellerPlan[] = [];
  const w = c.world2;
  if (w) {
    const ids = w.villages.map((v) => (v as { id: string }).id).sort();
    const sights = roadsideSights(c);
    const pairs: { a: string; b: string; len: number }[] = [];
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i]!, b = ids[(i + 1) % ids.length]!;
      if (a === b || pairs.some((p) => (p.a === b && p.b === a))) continue;
      const r = w.path(a, b, { openGates: true });
      if (r && r.length >= TRAVEL.minLen) pairs.push({ a, b, len: r.length });
    }
    pairs.sort((p, q) => q.len - p.len);
    for (const [k, pr] of pairs.slice(0, TRAVEL.max).entries()) {
      const r = w.path(pr.a, pr.b, { openGates: true })!;
      out.push(plan(`trav:${k}`, k, pr.a, pr.b, r.points, sights));
    }
  }
  cache.set(c, out);
  return out;
}

function plan(id: string, k: number, from: string, to: string, pts0: { x: number; z: number }[], sights: RoadsideSight[], side: number = TRAVEL.side, restS: (at: string) => number = () => TRAVEL.townS): TravellerPlan {
  // drop repeated points, then offset to the right of the way of travel
  const pts = pts0.filter((p, i) => i === 0 || Math.hypot(p.x - pts0[i - 1]!.x, p.z - pts0[i - 1]!.z) > 0.05);
  const right = (ps: { x: number; z: number }[]): { x: number; z: number }[] =>
    ps.map((p, i) => {
      const a = ps[Math.max(0, i - 1)]!, b = ps[Math.min(ps.length - 1, i + 1)]!;
      const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
      // right-hand side of the heading (facing +z the right hand is -x): walkers going opposite ways pass apart
      return { x: p.x - (tz / l) * side, z: p.z + (tx / l) * side };
    });
  const segs: Seg[] = [];
  let t = 0;
  const walk = (ax: number, az: number, bx: number, bz: number): void => {
    const d = Math.hypot(bx - ax, bz - az);
    if (d < 1e-3) return;
    segs.push({ t0: t, dur: d / TRAVEL.speed, ax, az, bx, bz, clip: 'walk' });
    t += d / TRAVEL.speed;
  };
  const stay = (x: number, z: number, dur: number, clip: TravellerClip, yaw: number, at: string): void => {
    segs.push({ t0: t, dur, ax: x, az: z, bx: x, bz: z, clip, yaw, at });
    t += dur;
  };
  let length = 0;
  const leg = (ps: { x: number; z: number }[], end: string, visited: Set<string>): void => {
    const rp = right(ps);
    // cross over from where the last leg ended (the other verge) — and, for the wrap, the end of the cycle meets its start
    const last = segs[segs.length - 1];
    if (last) walk(last.bx, last.bz, rp[0]!.x, rp[0]!.z);
    for (let i = 1; i < rp.length; i++) {
      const a = rp[i - 1]!, b = rp[i]!;
      if (end === to) length += Math.hypot(ps[i]!.x - ps[i - 1]!.x, ps[i]!.z - ps[i - 1]!.z);
      // a sight beside this piece of road, not yet visited this way: walk to the road point beside it, step over, stop
      const seen: { s: RoadsideSight; f: number }[] = [];
      for (const s of sights) {
        if (visited.has(s.id)) continue;
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        const f = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / l2));
        if (Math.hypot(a.x + dx * f - s.x, a.z + dz * f - s.z) <= TRAVEL.stopR) seen.push({ s, f });
      }
      seen.sort((p, q) => p.f - q.f);
      let cx = a.x, cz = a.z;
      for (const { s, f } of seen) {
        visited.add(s.id);
        const rx = a.x + (b.x - a.x) * f, rz = a.z + (b.z - a.z) * f;
        walk(cx, cz, rx, rz);
        const sp = sightSpot(s);
        walk(rx, rz, sp.x, sp.z);
        stay(sp.x, sp.z, s.kind === 'bench' ? TRAVEL.sitS : TRAVEL.drinkS, sp.clip, sp.yaw, s.id);
        walk(sp.x, sp.z, rx, rz);
        cx = rx;
        cz = rz;
      }
      walk(cx, cz, b.x, b.z);
    }
    const e = rp[rp.length - 1]!, pe = rp[Math.max(0, rp.length - 2)]!;
    stay(e.x, e.z, restS(end), 'idle', Math.atan2(e.x - pe.x, e.z - pe.z), end);
  };
  leg(pts, to, new Set());
  leg([...pts].reverse(), from, new Set());
  const first = segs[0]!, end = segs[segs.length - 1]!;
  walk(end.bx, end.bz, first.ax, first.az);
  const h = hash01(k * 104729 + Math.round(length));
  return { id, palette: Math.floor(hash01(k * 7 + 3) * 64), gender: hash01(k * 13 + 5) < 0.5 ? 'f' : 'm', elder: k % 4 === 3, from, to, length, cycle: t, phase: h * t, segs };
}

const cacheV1 = new Map<string, TravellerPlan[]>();

/**
 * W107: the wayfarers of a v1 world, on its footpaths (v2: none). Every village-to-village side path gets a walker,
 * then the longest camp paths (a villager who comes to look at the family's camp and walks home), up to TRAVEL_V1.max.
 * Same plan shape and clock as the road travellers (travellerAt), ids `trav1:k`; cached per seed + village set.
 */
export function v1TravellerPlans(c: HeightContext, seed: number, villages: readonly V1Village[]): TravellerPlan[] {
  if (c.world2) return [];
  const paths = v1Paths(c, seed, villages);
  const key = `${seed}|` + paths.map((p) => `${p.id}:${p.pts.length}`).join('|');
  const hit = cacheV1.get(key);
  if (hit) return hit;
  const side = paths.filter((p) => p.id.startsWith('side-') && p.length >= TRAVEL_V1.minLen);
  const camp = paths.filter((p) => p.id.startsWith('camp-') && p.id !== 'camp-lake' && p.length >= TRAVEL_V1.minLen).sort((a, b) => b.length - a.length);
  const pick = [...side, ...camp].slice(0, TRAVEL_V1.max);
  const sights = v1Sights(c, seed, villages);
  const out = pick.map((p, k) => {
    const pts = p.pts.map((q) => ({ x: q.x, z: q.z }));
    let from: string, to: string;
    if (p.id.startsWith('side-')) [from, to] = p.id.slice(5).split('~') as [string, string];
    else {
      // a villager from that village: start there, walk to the camp edge, look round, walk home
      from = p.id.slice(5);
      to = 'camp';
      pts.reverse();
    }
    return plan(`trav1:${k}`, k + 11, from, to, pts, sights, TRAVEL_V1.side, (at) => (at === 'camp' ? TRAVEL_V1.campS : TRAVEL_V1.townS));
  });
  if (cacheV1.size >= 8) cacheV1.delete(cacheV1.keys().next().value!);
  cacheV1.set(key, out);
  return out;
}

/** Where one traveller is at world time t (s). */
export function travellerAt(p: TravellerPlan, t: number): TravellerPose {
  const u = (((t + p.phase) % p.cycle) + p.cycle) % p.cycle;
  // binary search the segment
  let lo = 0, hi = p.segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (p.segs[mid]!.t0 <= u) lo = mid;
    else hi = mid - 1;
  }
  const s = p.segs[lo]!;
  const f = Math.max(0, Math.min(1, (u - s.t0) / (s.dur || 1)));
  const x = s.ax + (s.bx - s.ax) * f, z = s.az + (s.bz - s.az) * f;
  const yaw = s.yaw ?? Math.atan2(s.bx - s.ax, s.bz - s.az);
  return { id: p.id, x, z, yaw, clip: s.clip, at: s.at ?? null, lift: 0 };
}

/** The first world time (from 0) at which a traveller is stopped with this clip, mid-stop (e2e / QA helper). */
export function travellerWhen(p: TravellerPlan, clip: TravellerClip, at?: string): number | null {
  for (const s of p.segs) if (s.clip === clip && s.at && (!at || s.at.startsWith(at))) return (((s.t0 + s.dur / 2 - p.phase) % p.cycle) + p.cycle) % p.cycle;
  return null;
}

/** All travellers of this world at time t. */
export function travellersAt(c: HeightContext, t: number): TravellerPose[] {
  return travellerPlans(c).map((p) => travellerAt(p, t));
}

/** WQ4 A4: what a traveller tells you — where they are going, how far that still is, and the last sight they passed. */
export interface TravellerTalk {
  /** Village they walk to (or rest in), and road metres still to go (0 = resting there). */
  going: string;
  m: number;
  /** Village they came from. */
  from: string;
  /** The last roadside sight they stopped at on this leg (null = none yet), with its kind and metres from (x, z). */
  passed: { id: string; kind: 'spring' | 'bench'; m: number } | null;
}

/** Talk with traveller p at world time t; (x, z) is the listener (for "the spring is N m back"). W109: pass the state on v1. */
export function travellerTalk(c: HeightContext, p: TravellerPlan, t: number, x: number, z: number, state?: Pick<GameState, 'seed' | 'villages'>): TravellerTalk {
  const u = (((t + p.phase) % p.cycle) + p.cycle) % p.cycle;
  let i = p.segs.findIndex((s) => u >= s.t0 && u < s.t0 + s.dur);
  if (i < 0) i = p.segs.length - 1;
  // the village stop ahead (this leg's end), the road metres still to walk, and the sights already stopped at
  let going = p.to, m = 0;
  for (let k = i; k < p.segs.length + i; k++) {
    const s = p.segs[k % p.segs.length]!;
    const part = k === i ? 1 - (u - s.t0) / (s.dur || 1) : 1;
    if (s.at === p.to || s.at === p.from) {
      going = s.at;
      break;
    }
    if (s.clip === 'walk') m += Math.hypot(s.bx - s.ax, s.bz - s.az) * part;
  }
  const from = going === p.to ? p.from : p.to;
  const sights = new Map(sightsOf(c, state).map((s) => [s.id, s])); // W109: v1 wayside sights with the state
  let passed: TravellerTalk['passed'] = null;
  for (let k = i; k > i - p.segs.length; k--) {
    const s = p.segs[((k % p.segs.length) + p.segs.length) % p.segs.length]!;
    if (s.at === from) break;
    const sg = s.at ? sights.get(s.at) : undefined;
    if (sg && (k < i || u >= s.t0)) {
      passed = { id: sg.id, kind: sg.kind, m: Math.round(Math.hypot(sg.x - x, sg.z - z)) };
      break;
    }
  }
  return { going, m: Math.round(m), from, passed };
}

/** WQ4 A5: kinds of place a traveller tells about (story bosses, rescues and story encounters stay a surprise). */
export const RUMOUR_KINDS = ['dungeon_entrance', 'ruins', 'landmark', 'transport', 'festival', 'shelter', 'worksite', 'discovery', 'trail'] as const;
export type RumourKind = (typeof RUMOUR_KINDS)[number];
export interface TravellerRumour {
  id: string;
  kind: RumourKind;
  /** Straight-line metres from the listener, rounded to 10, and the compass way (n, ne, e, se, s, sw, w, nw; -z is north). */
  m: number;
  dir: 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
}

/**
 * A place worth a walk near the listener (x, z): one of the 3 nearest within 600 m, which one depends on the traveller.
 * `known` (A6): ids the family has already found (discovered poi:<id>) are skipped, so the rumour is news.
 */
export function travellerRumour(c: HeightContext, p: TravellerPlan, x: number, z: number, known?: ReadonlySet<string>): TravellerRumour | null {
  const w = c.world2;
  if (!w) return null;
  const near = w.poi
    .filter((q) => (RUMOUR_KINDS as readonly string[]).includes(q.kind) && !q.dynamicAnchor && !known?.has((q as { id: string }).id))
    .map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) }))
    .filter((e) => e.d > 25 && e.d <= 600)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  if (!near.length) return null;
  const k = Number(p.id.split(':')[1] ?? 0);
  const { q, d } = near[k % near.length]!;
  // compass: north is -z (the map's top)
  const a = Math.atan2(q.x - x, -(q.z - z));
  const dirs = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
  const dir = dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]!;
  return { id: (q as { id: string }).id, kind: q.kind as RumourKind, m: Math.max(10, Math.round(d / 10) * 10), dir };
}

/** WQ4 A6: the talk command — the host re-checks it and remembers the rumoured place for the map ('rumour:<poi>'). */
export type TravellerCommand = { type: 'travellerTalk' };
export const TALK_R = 4.5;

/** Talk to the traveller beside you: the rumoured place (not yet found) goes into `discovered` as rumour:<id>. */
export function travellerTalkCmd(state: GameState, events: GameEvent[], c: HeightContext): boolean {
  const p = state.player.position;
  let best: TravellerPlan | null = null, bd = TALK_R + 0.5; // a little slack for a moving traveller
  for (const q of travellerPlans(c)) {
    const pose = travellerAt(q, state.simTime ?? 0);
    const d = Math.hypot(pose.x - p.x, pose.z - p.z);
    if (d <= bd) [best, bd] = [q, d];
  }
  if (!best) return false;
  const known = (state.discovered ??= ['camp']);
  const r = travellerRumour(c, best, p.x, p.z, foundPois(state));
  if (!r) return true;
  if (!known.includes(`poi:${r.id}`) && !known.includes(`rumour:${r.id}`)) {
    known.push(`rumour:${r.id}`);
    events.push({ type: 'toast', key: 'toast.rumour_marked' });
  }
  return true;
}

/** Map places the family has already found (discovered poi:<id>). */
export function foundPois(state: Pick<GameState, 'discovered'>): Set<string> {
  return new Set((state.discovered ?? []).filter((d) => d.startsWith('poi:')).map((d) => d.slice(4)));
}

const keptTick = new WeakMap<object, number>();
/**
 * WQ4 A8 — the traveller was right: once the family finds a place a traveller told about (poi:<id> next to
 * rumour:<id>), the rumour becomes heard:<id> (the map's '?' goes, the place's own dot shows) and everyone gets a toast.
 * Cheap: looks every ~1 s of ticks. Host only (it edits the shared `discovered`).
 */
export function rumourKept(state: GameState, events: GameEvent[]): void {
  const n = (keptTick.get(state) ?? 0) + 1;
  keptTick.set(state, n % 30);
  if (n % 30 !== 0) return;
  const d = state.discovered;
  if (!d?.length) return;
  for (let i = 0; i < d.length; i++) {
    const k = d[i]!;
    if (!k.startsWith('rumour:')) continue;
    const id = k.slice(7);
    if (!d.includes(`poi:${id}`)) continue;
    d[i] = `heard:${id}`;
    events.push({ type: 'toast', key: 'toast.rumour_kept' });
  }
}

/** WQ4 A9: for each traveller, the nearest other traveller within r m (they look at each other as they pass), else null. */
export function travellerPartners(poses: readonly TravellerPose[], r = 4): (TravellerPose | null)[] {
  return poses.map((a) => {
    let best: TravellerPose | null = null, bd = r;
    for (const b of poses) {
      if (b === a) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d <= bd) [best, bd] = [b, d];
    }
    return best;
  });
}
