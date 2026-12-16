/**
 * WQ4 A2 — roadside sights on v2 roads (follow-up of the WQ4 A1 audit: walks of 150–160 m with nothing in sight). Every
 * road longer than ROADSIDE.spacing gets evenly spaced sights beside it, never near a village, a point of interest, a
 * bridge or another sight. Each sight is a waymarker post naming the nearest village each way along the roads, with the
 * road distance; beside it stands a spring (drink: thirst back up) or a bench (sit: stamina back). Pure: placed from the
 * terrain model alone, cached per terrain, the same on every client and never saved. v1 worlds have no roads: W108
 * puts the same sights beside the v1 footpaths (v1-wayside.ts; sightsOf / roadsideAt with the state).
 * Numbers are proposals.
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { hash01 } from './geom.ts';
import { waterAt } from './water.ts';
import { v1Sights, v1VillagesOf } from './v1-wayside.ts'; // W108 V1-WAYSIDE

export const ROADSIDE = {
  /** Roughly one sight per this many metres of road. */
  spacing: 120,
  /** No sight closer than this to a village, a POI, a dungeon, a bridge or another sight. */
  clearM: 50,
  /** Use reach. */
  useR: 3.5,
  /** Thirst a spring gives back (0..100). */
  springThirst: 60,
} as const;

export type RoadsideKind = 'spring' | 'bench';

export interface RoadsideSight {
  id: string;
  /** Post position (beside the road) and facing (toward the road). */
  x: number;
  z: number;
  y: number;
  yaw: number;
  kind: RoadsideKind;
  /** Nearest village each way along the roads, with the road metres from here (null = none that way). */
  ways: ({ village: string; m: number } | null)[];
}

export type RoadsideCommand = { type: 'roadsideUse' };

const cache = new WeakMap<object, RoadsideSight[]>();

function flatDry(c: HeightContext, x: number, z: number): boolean {
  if (waterAt(c, x, z, 1.3).kind !== 'dry') return false;
  const h = c.heightAt(x, z);
  for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) if (Math.abs(c.heightAt(x + dx, z + dz) - h) > 0.6) return false;
  return !c.world2?.roadAt(x, z) || c.world2.roadAt(x, z)!.w < 0.2; // off the road surface
}

/** The roadside sights of this world (v2 only). */
export function roadsideSights(c: HeightContext): RoadsideSight[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: RoadsideSight[] = [];
  const w = c.world2;
  if (w) {
    const villageIds = new Set(w.villages.map((v) => (v as { id: string }).id));
    const anchors: { x: number; z: number }[] = [
      ...w.villages,
      ...w.dungeons,
      ...w.bridges,
      ...w.lanterns,
    ].map((a) => ({ x: (a as { x: number }).x, z: (a as { z: number }).z }));
    const lenTo = new Map<string, { village: string; m: number } | null>();
    const nearestVillage = (node: string): { village: string; m: number } | null => {
      if (lenTo.has(node)) return lenTo.get(node)!;
      let best: { village: string; m: number } | null = null;
      for (const v of villageIds) {
        const r = node === v ? { length: 0 } : w.path(node, v, { openGates: true });
        if (r && (!best || r.length < best.m)) best = { village: v, m: r.length };
      }
      lenTo.set(node, best);
      return best;
    };
    for (const road of w.roads) {
      const n = Math.max(0, Math.round(road.length / ROADSIDE.spacing) - 1);
      for (let k = 1; k <= n; k++) {
        const sAt = (road.length * k) / (n + 1);
        // the road point at distance sAt
        const pts = road.pts;
        let i = 1;
        while (i < pts.length - 1 && pts[i]!.s < sAt) i++;
        const a = pts[i - 1]!, b = pts[i]!;
        const f = (sAt - a.s) / Math.max(1e-6, b.s - a.s);
        const px = a.x + (b.x - a.x) * f, pz = a.z + (b.z - a.z) * f;
        const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
        const side = { x: tz / tl, z: -tx / tl };
        if (anchors.some((q) => Math.hypot(q.x - px, q.z - pz) < ROADSIDE.clearM) || out.some((q) => Math.hypot(q.x - px, q.z - pz) < ROADSIDE.clearM)) continue;
        const off = road.halfWidth + Math.max(a.band, b.band) + 1.5; // past the blended verge
        let spot: { x: number; z: number; yaw: number } | null = null;
        for (const sg of hash01(k * 7919 + road.length) < 0.5 ? [1, -1] : [-1, 1]) {
          const x = px + side.x * off * sg, z = pz + side.z * off * sg;
          if (flatDry(c, x, z)) {
            spot = { x, z, yaw: Math.atan2(px - x, pz - z) };
            break;
          }
        }
        if (!spot) continue;
        const wa = nearestVillage(road.a), wb = nearestVillage(road.b);
        out.push({
          id: `rs:${road.id}:${k}`,
          ...spot,
          y: c.heightAt(spot.x, spot.z),
          kind: out.length % 2 === 0 ? 'spring' : 'bench',
          ways: [wa && { village: wa.village, m: Math.round(wa.m + sAt) }, wb && { village: wb.village, m: Math.round(wb.m + road.length - sAt) }],
        });
      }
    }
  }
  cache.set(c, out);
  return out;
}

/** W108: the sights of any world — v2 roadside, or v1 wayside beside the footpaths (needs the world's villages). */
export function sightsOf(c: HeightContext, state?: Pick<GameState, 'seed' | 'villages'>): RoadsideSight[] {
  if (c.world2) return roadsideSights(c);
  return state ? v1Sights(c, state.seed, v1VillagesOf(state)) : [];
}

/** The sight you stand at (null = none). W108: pass the state for the v1 wayside sights. */
export function roadsideAt(c: HeightContext, x: number, z: number, state?: Pick<GameState, 'seed' | 'villages'>): RoadsideSight | null {
  let best: RoadsideSight | null = null;
  let bd: number = ROADSIDE.useR;
  for (const s of sightsOf(c, state)) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Drink at a spring / sit on a bench. */
export function roadsideUse(state: GameState, events: GameEvent[], c: HeightContext): boolean {
  const p = state.player.position;
  const s = roadsideAt(c, p.x, p.z, state); // W108: v1 wayside too
  if (!s || state.player.mounted) return false;
  const v = state.vitals;
  if (s.kind === 'spring') {
    v.thirst = Math.min(100, v.thirst + ROADSIDE.springThirst);
    events.push({ type: 'toast', key: 'toast.roadside_drink' });
  } else {
    v.stamina = v.maxStamina;
    events.push({ type: 'toast', key: 'toast.roadside_rest' });
  }
  return true;
}
