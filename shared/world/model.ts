/**
 * T-36 A1 — deterministic world v2 model built from data/world-map.json.
 * One call gives the final ground (`heightAt` = authored base terrain + carved rivers + flattened roads), the road and river
 * geometry for the client, and every authored anchor (villages, POI, dungeon entrances, lanterns, boss arena anchors,
 * safe zones, spawn zones). Pure: no clocks, no Math.random, no three.js; the same seed always gives the same world.
 */
import { SegGrid, smoothstep, type P2 } from './geom.ts';
import { WORLD_MAP, type MapNode, type MapPoi, type RegionId, type Surface } from './map-data.ts';
import { overlayAt, regionAt, type RegionHit } from './regions.ts';
import { buildRivers, channelHeight, pickRiverPool, poolExtra, riverReach, type River, type RiverPool } from './rivers.ts';
import { buildRoads, keepsWater, type Bridge, type Road } from './roads.ts';

export interface World2Env {
  /** Terrain before rivers and roads (region elevation + noise + lake bowl). */
  baseHeightAt: (x: number, z: number) => number;
  lake: { x: number; z: number };
  lakeRadius: number;
  waterLevel: number;
  /** Story stream crossing (computeStorySites().stream): the 'quiet' river and the quiet_crossing node snap to it. */
  stream?: P2;
}

export interface Anchor {
  id: string;
  x: number;
  z: number;
  radius: number;
  region: string;
}
export interface PoiAnchor extends Anchor {
  kind: string;
  chapter?: number;
  signal?: string;
  /** Story-computed position (e.g. Il in the lake, the ch1 bridge); the anchor is the design hint only. */
  dynamicAnchor?: string;
}
export interface DungeonAnchor extends Anchor {
  entrance: string;
  chapter: number;
}
export interface LanternAnchor extends Anchor {
  chapter: number;
  signal?: string;
  /** Set when the lantern stands inside a dungeon space (its surface x, z is only the entrance region). */
  space?: string;
}
export interface ArenaAnchor extends Anchor {
  chapter: number;
  space: string;
}

export interface RoadHit {
  road: Road;
  /** Distance to the road centre line. */
  d: number;
  /** Road surface height at the nearest centre-line point. */
  y: number;
  /** 1 on the flattened core, 0 outside the blend band. */
  w: number;
}
export interface RiverHit {
  river: River;
  d: number;
  surface: number;
  /** Water depth at (x, z) on the final ground; <= 0 means dry bank. */
  depth: number;
}

export interface PathResult {
  nodes: string[];
  roads: Road[];
  length: number;
  points: P2[];
}

export interface World2Model {
  readonly seed: number;
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  readonly nodes: ReadonlyMap<string, MapNode>;
  readonly roads: readonly Road[];
  readonly bridges: readonly Bridge[];
  readonly rivers: readonly River[];
  /** W56: the one deep swim pool in a river (null when no river qualifies). */
  readonly pool: RiverPool | null;
  readonly villages: readonly Anchor[];
  readonly poi: readonly PoiAnchor[];
  readonly dungeons: readonly DungeonAnchor[];
  readonly lanterns: readonly LanternAnchor[];
  readonly bossArenas: readonly ArenaAnchor[];
  readonly safeZones: readonly Anchor[];
  readonly spawnZones: readonly Anchor[];
  baseHeightAt(x: number, z: number): number;
  heightAt(x: number, z: number): number;
  regionAt(x: number, z: number): RegionHit;
  overlayAt(x: number, z: number): string | null;
  roadAt(x: number, z: number): RoadHit | null;
  riverAt(x: number, z: number): RiverHit | null;
  /** Ground material id for the client splat and footsteps: a road surface, 'riverbed', or the region id. */
  groundAt(x: number, z: number): Surface | 'riverbed' | RegionId;
  isSafe(x: number, z: number): boolean;
  /** Shortest road route between two graph nodes. `openGates` false skips gated edges (story locks). */
  path(from: string, to: string, opts?: { openGates?: boolean }): PathResult | null;
  /** Nearest graph node to a point. */
  nearestNode(x: number, z: number): MapNode;
}

const GRID = 32;
/** Players are kept inside ±this many metres on the v2 map (the hook in create-game.ts uses the same number). */
export const WORLD2_PLAY_HALF = 990;
/** W8: radius of the dry ground kept around a dungeon entrance: boss room (14 m) + corridor (70 m) + 6 m (shared/world/spaces.ts). */
export const DUNGEON_LIFT_R = 90;

const anchor = (o: { id: string; x: number; z: number; radius?: number; region?: string }, r = 12): Anchor => ({
  id: o.id,
  x: o.x,
  z: o.z,
  radius: o.radius ?? r,
  region: o.region ?? '',
});

export function createWorld2Model(seed: number, env: World2Env): World2Model {
  const base = env.baseHeightAt;
  const nodes = new Map<string, MapNode>(WORLD_MAP.trailGraph.nodes.map((n) => [n.id, { ...n }]));
  if (env.stream && nodes.has('quiet_crossing')) {
    // The crossing node sits on the camp bank, so only the story-gated edge (bridge_or_ferry) spans the stream.
    const c = WORLD_MAP.camp;
    const d = Math.hypot(c.x - env.stream.x, c.z - env.stream.z) || 1;
    const off = 7;
    nodes.set('quiet_crossing', { id: 'quiet_crossing', x: env.stream.x + ((c.x - env.stream.x) / d) * off, z: env.stream.z + ((c.z - env.stream.z) / d) * off });
  }

  // Village plateaus: the ground eases towards the centre height, so houses stand level and dry.
  const plateaus = WORLD_MAP.villages.map((v) => ({ x: v.centre[0], z: v.centre[1], r: v.radius, y: Math.max(base(v.centre[0], v.centre[1]), env.waterLevel + 1.2) }));
  // A3: quest places (POI, surface lanterns) that the seed's water level would wet get a small dry pad of their own.
  const dryPad = (x: number, z: number, r: number) => {
    if (base(x, z) < env.waterLevel + 1.2) plateaus.push({ x, z, r, y: env.waterLevel + 1.2 });
  };
  for (const p of WORLD_MAP.poi) if (!p.dynamicAnchor && p.signal) dryPad(p.x, p.z, Math.max(10, p.radius ?? 12));
  for (const l of WORLD_MAP.lanterns) if (!l.dynamicAnchor && !l.space) dryPad(l.x, l.z, 8); // 'space' lanterns stand inside a dungeon space
  // W8: a dungeon space (boss room + 70 m corridor, shared/world/spaces.ts) needs dry ground in every direction it may
  // take: low ground around each dungeon entrance is raised (never lowered) to waterLevel + 1.4; the lake is left alone.
  const lifts = WORLD_MAP.dungeonEntrances.map((d) => ({ x: d.x, z: d.z, r: DUNGEON_LIFT_R, y: env.waterLevel + 1.4 }));
  const levelled = (x: number, z: number): number => {
    let h = base(x, z);
    for (const p of plateaus) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d >= p.r + 26) continue;
      const w = 0.9 * (1 - smoothstep(p.r * 0.5, p.r + 26, d));
      h += (p.y - h) * w;
    }
    for (const p of lifts) {
      if (h >= p.y) continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d >= p.r + 30) continue;
      const w = (1 - smoothstep(p.r, p.r + 30, d)) * smoothstep(env.lakeRadius + 6, env.lakeRadius + 26, Math.hypot(x - env.lake.x, z - env.lake.z));
      h += (p.y - h) * w;
    }
    return h;
  };

  const rivers = buildRivers(WORLD_MAP.rivers, { baseHeightAt: levelled, lake: env.lake, lakeRadius: env.lakeRadius, waterLevel: env.waterLevel, stream: env.stream });
  const { roads, bridges } = buildRoads(nodes, WORLD_MAP.trailGraph.edges, { seed, baseHeightAt: levelled, lake: env.lake, lakeRadius: env.lakeRadius, rivers });
  // W56 (S-5fcf810): one deep swim pool mid-river, far from every road / ford (the bed only)
  const pool = pickRiverPool(rivers, roads, WORLD_MAP.villages.map((v) => ({ x: v.centre[0], z: v.centre[1], radius: v.radius })), env.lake, env.lakeRadius);
  const poolRiver = pool ? rivers.findIndex((r) => r.id === pool.river) : -1;

  // Segment grids: id = owner index * 4096 + segment index.
  const riverGrid = new SegGrid(GRID);
  rivers.forEach((r, ri) => {
    const pad = riverReach(r) + 1;
    for (let i = 1; i < r.pts.length; i++) riverGrid.add(ri * 4096 + i, r.pts[i - 1]!.x, r.pts[i - 1]!.z, r.pts[i]!.x, r.pts[i]!.z, pad);
  });
  const roadGrid = new SegGrid(GRID);
  roads.forEach((r, ri) => {
    const pad = r.halfWidth + Math.max(...r.pts.map((p) => p.band)) + 1;
    for (let i = 1; i < r.pts.length; i++) roadGrid.add(ri * 4096 + i, r.pts[i - 1]!.x, r.pts[i - 1]!.z, r.pts[i]!.x, r.pts[i]!.z, pad);
  });

  // audit B: the per-sample scans write into scratch fields (no object per candidate); the public hits are built
  // from them only when asked for. Same arithmetic and tie-breaking as before (bit-identical heights).
  let rvI = -1;
  let rvD = 0;
  let rvS = 0;
  function scanRiver(x: number, z: number): boolean {
    rvI = -1;
    const ids = riverGrid.near(x, z);
    for (let k = 0; k < ids.length; k++) {
      const id = ids[k]!;
      const r = rivers[id >> 12]!;
      const a = r.pts[(id & 4095) - 1]!;
      const b = r.pts[id & 4095]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const l2 = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / l2));
      const d = Math.hypot(x - a.x - abx * t, z - a.z - abz * t);
      if (d < riverReach(r) && (rvI < 0 || d < rvD)) {
        rvI = id >> 12;
        rvD = d;
        rvS = a.surface + (b.surface - a.surface) * t;
      }
    }
    return rvI >= 0;
  }
  function nearestRiver(x: number, z: number): { river: River; d: number; surface: number } | null {
    return scanRiver(x, z) ? { river: rivers[rvI]!, d: rvD, surface: rvS } : null;
  }

  let rdI = -1;
  let rdD = 0;
  let rdY = 0;
  let rdW = 0;
  function scanRoad(x: number, z: number): boolean {
    rdI = -1;
    const ids = roadGrid.near(x, z);
    for (let k = 0; k < ids.length; k++) {
      const id = ids[k]!;
      const r = roads[id >> 12]!;
      const a = r.pts[(id & 4095) - 1]!;
      const b = r.pts[id & 4095]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const l2 = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / l2));
      const d = Math.hypot(x - a.x - abx * t, z - a.z - abz * t);
      const w = 1 - smoothstep(r.halfWidth, r.halfWidth + Math.max(a.band, b.band), d);
      if (w <= 0) continue;
      if (rdI < 0 || w > rdW || (w === rdW && d < rdD)) {
        rdI = id >> 12;
        rdD = d;
        rdY = a.y + (b.y - a.y) * t;
        rdW = w;
      }
    }
    return rdI >= 0;
  }
  function nearestRoad(x: number, z: number): RoadHit | null {
    return scanRoad(x, z) ? { road: roads[rdI]!, d: rdD, y: rdY, w: rdW } : null;
  }

  const carved = (x: number, z: number): number => {
    const h = levelled(x, z);
    if (!scanRiver(x, z)) return h;
    const river = rivers[rvI]!;
    const reach = riverReach(river);
    let cut = Math.min(h, channelHeight(river, rvS, rvD));
    if (rvI === poolRiver) cut -= poolExtra(pool!, river, Math.hypot(x - pool!.x, z - pool!.z), rvD); // W56
    return cut + (h - cut) * smoothstep(reach - 4, reach, rvD);
  };

  function heightAt(x: number, z: number): number {
    const h = carved(x, z);
    if (!scanRoad(x, z)) return h;
    const y = rdY;
    const w = rdW;
    if (keepsWater(roads[rdI]!.surface)) {
      if (scanRiver(x, z) && rvD < rivers[rvI]!.width / 2 + 2.5) return h;
    }
    return h + (y - h) * w;
  }

  function riverAt(x: number, z: number): RiverHit | null {
    const rv = nearestRiver(x, z);
    if (!rv) return null;
    return { river: rv.river, d: rv.d, surface: rv.surface, depth: rv.surface - heightAt(x, z) };
  }

  const villages = WORLD_MAP.villages.map((v) => anchor({ id: v.id, x: v.centre[0], z: v.centre[1], radius: v.radius, region: v.region }));
  const poi: PoiAnchor[] = WORLD_MAP.poi.map((p: MapPoi) => ({ ...anchor(p), kind: p.kind, chapter: p.chapter, signal: p.signal, dynamicAnchor: p.dynamicAnchor }));
  const dungeons: DungeonAnchor[] = WORLD_MAP.dungeonEntrances.map((d) => ({ ...anchor(d), entrance: d.entrance, chapter: d.chapter }));
  const lanterns: LanternAnchor[] = WORLD_MAP.lanterns.map((l) => ({ ...anchor(l, 7), chapter: l.chapter, signal: l.signal, space: l.space }));
  const bossArenas: ArenaAnchor[] = WORLD_MAP.bossArenas.map((a) => ({ ...anchor(a, 32), chapter: a.chapter, space: a.space }));
  const safeZones = WORLD_MAP.safeZones.map((z) => anchor(z));
  const spawnZones = WORLD_MAP.spawnZones.map((z) => anchor(z));

  // Graph adjacency over the built roads.
  const adj = new Map<string, { to: string; road: Road }[]>();
  for (const r of roads) {
    (adj.get(r.a) ?? adj.set(r.a, []).get(r.a)!).push({ to: r.b, road: r });
    (adj.get(r.b) ?? adj.set(r.b, []).get(r.b)!).push({ to: r.a, road: r });
  }

  function path(from: string, to: string, opts: { openGates?: boolean } = {}): PathResult | null {
    if (!nodes.has(from) || !nodes.has(to)) return null;
    const open = opts.openGates ?? true;
    const dist = new Map<string, number>([[from, 0]]);
    const prev = new Map<string, { node: string; road: Road }>();
    const done = new Set<string>();
    for (;;) {
      let u: string | null = null;
      let bd = Infinity;
      for (const [k, v] of dist) if (!done.has(k) && v < bd) [u, bd] = [k, v];
      if (u === null || u === to) break;
      done.add(u);
      for (const { to: v, road } of adj.get(u) ?? []) {
        if (!open && road.gate) continue;
        const nd = bd + road.length;
        if (nd < (dist.get(v) ?? Infinity)) {
          dist.set(v, nd);
          prev.set(v, { node: u, road });
        }
      }
    }
    if (!dist.has(to)) return null;
    const seq: string[] = [to];
    const rs: Road[] = [];
    for (let c = to; c !== from; ) {
      const p = prev.get(c)!;
      rs.unshift(p.road);
      seq.unshift(p.node);
      c = p.node;
    }
    const points: P2[] = [{ x: nodes.get(from)!.x, z: nodes.get(from)!.z }];
    seq.slice(0, -1).forEach((n, i) => {
      const r = rs[i]!;
      const ps = r.a === n ? r.pts : [...r.pts].reverse();
      for (const p of ps.slice(1)) points.push({ x: p.x, z: p.z });
    });
    return { nodes: seq, roads: rs, length: dist.get(to)!, points };
  }

  function nearestNode(x: number, z: number): MapNode {
    let best: MapNode | null = null;
    let bd = Infinity;
    for (const n of nodes.values()) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bd) [best, bd] = [n, d];
    }
    return best!;
  }

  return {
    seed,
    bounds: WORLD_MAP.coordinateSystem.bounds,
    nodes,
    roads,
    bridges,
    pool,
    rivers,
    villages,
    poi,
    dungeons,
    lanterns,
    bossArenas,
    safeZones,
    spawnZones,
    baseHeightAt: base,
    heightAt,
    regionAt,
    overlayAt,
    roadAt: nearestRoad,
    riverAt,
    groundAt(x, z) {
      const rd = nearestRoad(x, z);
      if (rd && rd.w > 0.5) return rd.road.surface;
      const rv = riverAt(x, z);
      if (rv && rv.depth > 0) return 'riverbed';
      return regionAt(x, z).id;
    },
    isSafe(x, z) {
      return safeZones.some((s) => Math.hypot(x - s.x, z - s.z) <= s.radius);
    },
    path,
    nearestNode,
  };
}
