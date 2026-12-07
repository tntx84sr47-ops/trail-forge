/**
 * T-33 T33d — small region props from the packs (data/regions/*.json `props`), so each region reads as a lived-in
 * place: fish racks and baskets by the lake, sawhorses and log stacks in the forest, haystacks and troughs on the
 * meadow, ore carts and cairns on the ridge, buoys and drying nets on the lighthouse coast. Placed round each region's
 * village (just outside its fence ring) and beside its finds, on dry gentle ground off the road. Decorative only (no
 * collision, nothing saved); pure and deterministic per terrain. v2 Moontrail only.
 *
 * Big pack props (watermill, windmill, forge, market awning, boardwalk, storm shutter, small jetty) are buildings or
 * need a shoreline: left to the village / art owners. Only these small kinds are placed.
 */
import type { HeightContext } from '../terrain.ts';
import { waterAt } from './water.ts';
import { REGION_PACKS, regionFinds } from './region-packs.ts';
import type { GameState } from '../types.ts';
import { stables, STABLE } from './stables.ts';
import { pastureFence } from './pasture.ts';
import { rails } from './horse-hitch.ts';
import { roadsideSights } from './roadside.ts';
import { SOLID_R } from './village-solids.ts';

export type PropKind =
  | 'fish_rack' | 'woven_basket' | 'waterside_bench'
  | 'sawhorse' | 'log_stack' | 'resin_pot' | 'wooden_waymarker'
  | 'haystack' | 'fence' | 'water_trough'
  | 'ore_cart' | 'trail_cairn' | 'rope_rail'
  | 'buoy' | 'drying_net' | 'boat_cradle';

/** Pack prop names that are placed (the rest are buildings / need a shore). */
export const SMALL_PROPS: ReadonlySet<string> = new Set<PropKind>([
  'fish_rack', 'woven_basket', 'waterside_bench', 'sawhorse', 'log_stack', 'resin_pot', 'wooden_waymarker', 'haystack', 'fence',
  'water_trough', 'ore_cart', 'trail_cairn', 'rope_rail', 'buoy', 'drying_net', 'boat_cradle',
]);

export const PROPS = {
  /** Props round a village: this many, between radius + ringIn and radius + ringOut. */
  perVillage: 10,
  ringIn: 8,
  ringOut: 26,
  /** Props beside a find (2–5 m away). */
  perFind: 2,
  /** Ground rise allowed 1.5 m away. */
  maxRise: 0.5,
  /** Clear of the road surface by this road weight. */
  roadW: 0.1,
  /** Clear of another prop (m). */
  gap: 2.2,
} as const;

export interface RegionProp {
  kind: PropKind;
  region: string;
  /** The cluster it belongs to: `v:<village>` or `f:<find>` (the client draws and culls one mesh per cluster). */
  at: string;
  x: number;
  z: number;
  y: number;
  yaw: number;
}

const cache = new WeakMap<object, RegionProp[]>();

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const u01 = (s: string) => hash(s) / 4294967296;

function flat(c: HeightContext, x: number, z: number): boolean {
  if (waterAt(c, x, z, 1.3).kind !== 'dry') return false;
  const h = c.heightAt(x, z);
  for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) if (Math.abs(c.heightAt(x + dx, z + dz) - h) > PROPS.maxRise) return false;
  return (c.world2?.roadAt(x, z)?.w ?? 0) < PROPS.roadW;
}

/** The region props of a v2 terrain (the game draws them only in v2 Moontrail worlds). */
export function regionProps(c: HeightContext): RegionProp[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: RegionProp[] = [];
  const w = c.world2;
  if (w) {
    const free = (x: number, z: number) => out.every((p) => Math.hypot(p.x - x, p.z - z) >= PROPS.gap);
    const put = (kind: PropKind, region: string, at: string, x: number, z: number, key: string) => {
      if (!flat(c, x, z) || !free(x, z)) return false;
      out.push({ kind, region, at, x, z, y: c.heightAt(x, z), yaw: u01(key + 'y') * Math.PI * 2 });
      return true;
    };
    for (const pack of REGION_PACKS) {
      const kinds = ((pack as unknown as { props: string[] }).props ?? []).filter((k) => SMALL_PROPS.has(k)) as PropKind[];
      if (!kinds.length) continue;
      const v = w.villages.find((a) => a.id === pack.village);
      if (v) {
        let placed = 0;
        for (let k = 0; k < PROPS.perVillage * 6 && placed < PROPS.perVillage; k++) {
          const key = `${pack.id}:v:${k}`;
          const a = u01(key + 'a') * Math.PI * 2;
          const d = v.radius + PROPS.ringIn + u01(key + 'd') * (PROPS.ringOut - PROPS.ringIn);
          if (put(kinds[placed % kinds.length]!, pack.id, `v:${v.id}`, v.x + Math.sin(a) * d, v.z + Math.cos(a) * d, key)) placed++;
        }
      }
      for (const f of regionFinds(c).filter((q) => q.region === pack.id)) {
        let placed = 0;
        for (let k = 0; k < 12 && placed < PROPS.perFind; k++) {
          const key = `${f.id}:${k}`;
          const a = u01(key + 'a') * Math.PI * 2;
          const d = 2 + u01(key + 'd') * 3;
          if (put(kinds[(hash(f.id) + placed) % kinds.length]!, pack.id, `f:${f.id}`, f.x + Math.sin(a) * d, f.z + Math.cos(a) * d, key)) placed++;
        }
      }
    }
  }
  cache.set(c, out);
  return out;
}

// ---- what the props keep clear of in a live world (state-dependent, so a filter on top of the pure placement) ----

export const PROPS_CLEAR = {
  /** From a stable's centre (its paddock is STABLE.w x STABLE.d). */
  stable: Math.hypot(STABLE.w, STABLE.d) / 2 + 2,
  /** Outside a pasture fence by this much. */
  pasture: 1.5,
  rail: 3,
  roadside: 2.5,
  build: 3,
  /** Added to a village building's solid radius. */
  building: 1.5,
} as const;

/** The props of this world that keep clear of stables, pastures, rails, roadside sights, builds and village buildings. */
export function propsClear(state: GameState, c: HeightContext): RegionProp[] {
  const st = stables(state);
  const fences = st.map((s) => pastureFence(s, c));
  const rs = rails(state);
  const sights = roadsideSights(c);
  const blds = state.builds ?? [];
  const vb = state.villages.flatMap((v) => (v.buildings as unknown as { type: string; x: number; z: number }[]) ?? []);
  return regionProps(c).filter((p) => {
    if (st.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < PROPS_CLEAR.stable)) return false;
    if (fences.some((f) => Math.hypot(f.cx - p.x, f.cz - p.z) < (f.posts.length ? Math.hypot(f.posts[0]!.x - f.cx, f.posts[0]!.z - f.cz) : 0) + PROPS_CLEAR.pasture)) return false;
    if (rs.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < PROPS_CLEAR.rail)) return false;
    if (sights.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < PROPS_CLEAR.roadside)) return false;
    if (blds.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < PROPS_CLEAR.build)) return false;
    if (vb.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < (SOLID_R[b.type] ?? 1.5) + PROPS_CLEAR.building)) return false;
    return true;
  });
}
