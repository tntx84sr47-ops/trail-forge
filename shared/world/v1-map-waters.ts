/**
 * WORLD W118 V1-MAP-WATERS: what the family map of a v1 world shows of its waters and walks. The 3D world has had its
 * footpaths since W106 and its brook since W112, but the map drew only the relief, villages and camp. This module turns
 * the very same data the 3D layers use (v1Paths, v1BrooksOf, brookBanks) into flat map marks; the client
 * (ui/panels/map-v1-waters.ts) draws them once into the cached map base. Pure: no DOM, no three.
 */
import { createHeightContext } from '../terrain.ts';
import { brookBanks } from './v1-brook-banks.ts';
import { v1BrooksOf, type BrookWorld } from './v1-brook.ts';
import { v1Paths, type P2 } from './v1-paths.ts';

export const V1_MAP_WATERS = {
  /** a path at least this wide (m) is a main path (camp to a village or the lake); narrower ones are side paths */
  mainPathW: 1.4,
  /** brook line width on the map (screen px) at the spring and at the mouth, when the real width is thinner */
  brookMinPx: 1.4,
  brookMouthPx: 3.4,
} as const;

export interface MapBrookPoint { x: number; z: number; /** real width (m) */ w: number; /** 0 at the spring … 1 at the mouth */ t: number }
export interface MapBrook { id: string; pts: MapBrookPoint[]; spring: P2; mouth: P2; seep: boolean; ponds: { cell: number; cells: P2[]; x: number; z: number }[] }
export interface MapPath { id: string; main: boolean; width: number; pts: P2[] }
export interface MapCrossing { kind: 'stones' | 'log'; x: number; z: number; /** direction of the crossing (radians, atan2(dx, dz)) */ yaw: number; /** log length / stones span (m) */ len: number; stones: P2[] }
export interface MapWaters { brooks: MapBrook[]; paths: MapPath[]; crossings: MapCrossing[] }

/** What the map needs of the world (a GameState fits). */
export interface MapWatersWorld extends BrookWorld {
  camp: P2;
  villages?: readonly { id: string; center: { x: number; z: number }; radius: number }[];
}

const memo = new Map<string, MapWaters>();

/** The waters and walks of a v1 world for its map (empty on v2: its own map draws real rivers and roads). */
export function v1MapWaters(st: MapWatersWorld, heightAt: (x: number, z: number) => number, waterLevel: number): MapWaters {
  if (st.worldV === 2) return { brooks: [], paths: [], crossings: [] };
  const builtList = [...(st.builds ?? []), ...(st.farms ?? [])];
  const key = `${st.seed}|${st.mapId}|${(st.villages ?? []).map((v) => v.id).join()}|${builtList.map((b) => `${Math.round(b.x)},${Math.round(b.z)}`).join(';')}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const paths = v1Paths(c, st.seed, villages);
  const brooks = v1BrooksOf(st);
  const built = builtList.map((b) => ({ x: b.x, z: b.z }));
  const logs = brooks.length ? brookBanks(brooks, st.seed, { camp: st.camp, villages, built, paths }, heightAt, waterLevel).logs : [];
  const out: MapWaters = {
    brooks: brooks.map((b) => ({
      id: b.id,
      pts: b.pts.map((p) => ({ x: p.x, z: p.z, w: p.w, t: b.length > 0 ? Math.min(1, p.s / b.length) : 0 })),
      spring: { x: b.spring.x, z: b.spring.z },
      mouth: { x: b.mouth.x, z: b.mouth.z },
      seep: b.seep,
      ponds: b.ponds.map((p) => ({ cell: p.cell, cells: p.cells, x: p.x, z: p.z })),
    })),
    paths: paths.map((p) => ({ id: p.id, main: p.width >= V1_MAP_WATERS.mainPathW, width: p.width, pts: p.pts })),
    crossings: [
      ...brooks.flatMap((b) =>
        b.crossings.map((cr): MapCrossing => {
          let len = 0;
          for (const s of cr.stones) len = Math.max(len, Math.hypot(s.x - cr.x, s.z - cr.z) * 2);
          return { kind: 'stones', x: cr.x, z: cr.z, yaw: cr.yaw, len: Math.max(len, 2), stones: cr.stones.map((s) => ({ x: s.x, z: s.z })) };
        }),
      ),
      ...logs.map((l): MapCrossing => ({ kind: 'log', x: l.x, z: l.z, yaw: l.yaw, len: l.len, stones: [] })),
    ],
  };
  if (memo.size > 8) memo.clear();
  memo.set(key, out);
  return out;
}

/** The map line width (screen px) of a brook point at `k` px per metre: real width, never thinner than a line that grows downstream. */
export function brookLinePx(p: MapBrookPoint, k: number): number {
  const { brookMinPx, brookMouthPx } = V1_MAP_WATERS;
  return Math.max(p.w * k, brookMinPx + (brookMouthPx - brookMinPx) * p.t);
}
