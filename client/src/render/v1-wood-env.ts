/**
 * GFX-FAMILY-LAND (LIVEOPS): the ground rules the LIVEOPS world layers use (woodcraft-model WoodEnv), for the family
 * (v1) world, so its land gets the same life as the v2 worlds. Pure (no three.js), from WORLD's own pure v1 pieces
 * (read, never changed): the v1 terrain height, the drawn lake square, the W112 brooks, the v1 paths, the decorative
 * woods' density (v1WoodsDensity), the brooks' own ponds, the quest sites, the camp, and the player's builds and farms. Good ground: inside
 * the play square, above the water and off the lake, the brooks, the paths, the camp, the villages' worked ring, the
 * quest sites and anything the family has built.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1WoodsDensity } from '@shared/world/region-trees.ts';
import { V1_BROOK, v1BrooksOf } from '@shared/world/v1-brook.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';
import { v1VillagesOf } from '@shared/world/v1-wayside.ts';
import { questSites } from '@shared/quest-sites.ts';
import type { WoodEnv } from './woodcraft-model.ts';

export const V1_LAND = {
  /** The play square's half size (m) the layers keep inside. */
  half: 470,
  /** Kept this far (m) off: a brook's water edge, a path's edge, the lake's drawn square, the camp, a build. */
  brook: 4,
  path: 3,
  lake: 8,
  camp: 45,
  build: 9,
  /** The villages' worked ring kept open: radius + this (m). */
  village: 24,
  /** Above the lake's water by at least this (m). */
  dry: 0.4,
  /** Spatial hash cell for the line tests (m). */
  cell: 24,
} as const;

/** Squared distance from p to the segment a–b. */
function seg2(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

/** A grid of line segments (with their keep-off half widths) for fast «near a line» tests. */
class Lines {
  private readonly grid = new Map<string, number[][]>();
  add(a: { x: number; z: number }, b: { x: number; z: number }, half: number): void {
    const C = V1_LAND.cell, r = half;
    for (let i = Math.floor((Math.min(a.x, b.x) - r) / C); i <= Math.floor((Math.max(a.x, b.x) + r) / C); i++) {
      for (let j = Math.floor((Math.min(a.z, b.z) - r) / C); j <= Math.floor((Math.max(a.z, b.z) + r) / C); j++) {
        const k = `${i},${j}`;
        let l = this.grid.get(k);
        if (!l) this.grid.set(k, (l = []));
        l.push([a.x, a.z, b.x, b.z, half]);
      }
    }
  }
  near(x: number, z: number): boolean {
    const C = V1_LAND.cell;
    for (const s of this.grid.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []) if (seg2(x, z, s[0]!, s[1]!, s[2]!, s[3]!) < s[4]! * s[4]!) return true;
    return false;
  }
}

/** The family (v1) world's WoodEnv; null on v2 (the layers use woodcraft-env there). */
export function v1WoodEnv(st: GameState): WoodEnv | null {
  if (st.worldV === 2) return null;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = v1VillagesOf(st);
  const lines = new Lines();
  const keep: { x: number; z: number; r: number }[] = [];
  for (const b of v1BrooksOf(st)) {
    for (let i = 1; i < b.pts.length; i++) lines.add(b.pts[i - 1]!, b.pts[i]!, b.pts[i]!.w / 2 + V1_LAND.brook);
    // the brook's own little ponds (WORLD W112): their cells' extent kept clear
    for (const q of b.ponds) keep.push({ x: q.x, z: q.z, r: Math.max(...q.cells.map((k) => Math.hypot(k.x - q.x, k.z - q.z)), 0) + q.cell + V1_LAND.brook });
  }
  for (const p of v1Paths(c, st.seed, villages)) {
    for (let i = 1; i < p.pts.length; i++) lines.add(p.pts[i - 1]!, p.pts[i]!, p.width / 2 + V1_LAND.path);
  }
  const built = [...(st.builds ?? []), ...((st as unknown as { farms?: readonly { x: number; z: number }[] }).farms ?? [])].map((b) => ({ x: b.x, z: b.z }));
  for (const q of questSites(1)) keep.push({ x: q.x, z: q.z, r: Math.max(6, q.radius * 0.6) });
  const L = V1_BROOK.lakeHalfM + V1_LAND.lake;
  const ok = (x: number, z: number): boolean => {
    if (Math.abs(x) > V1_LAND.half || Math.abs(z) > V1_LAND.half) return false;
    if (Math.abs(x - c.lake.x) < L && Math.abs(z - c.lake.z) < L) return false;
    if (c.heightAt(x, z) < c.waterLevel + V1_LAND.dry) return false;
    if (Math.hypot(x - c.camp.x, z - c.camp.z) < V1_LAND.camp) return false;
    if (villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + V1_LAND.village)) return false;
    if (built.some((b) => Math.hypot(b.x - x, b.z - z) < V1_LAND.build)) return false;
    return !lines.near(x, z);
  };
  return {
    height: c.heightAt,
    ok,
    density: (x, z) => v1WoodsDensity(st.seed, x, z),
    region: () => 'meadow',
    camp: { x: c.camp.x, z: c.camp.z },
    keep,
    villages: villages.map((v) => ({ id: v.id, x: v.x, z: v.z, r: v.r })),
  };
}
