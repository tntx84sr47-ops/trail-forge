/** Visual-only framing for the three L2 authored scenes. No quest or camera-clock ownership. */
import type { Vec } from './cutscene.ts';

type Point = { x: number; z: number };
export interface SceneAnchorInput {
  player: Point;
  camp: Point;
  mapId: string;
  /** From the same questSites/questSitesV2 result used by LanternArtView, not world-map coordinates. */
  lakeSite?: Point;
  /** V2: flooded_shrine's actual forward vector toward its door. V1: optional. */
  lakeForward?: Point;
  worldV: 1 | 2;
  heightAt(x: number, z: number): number;
}
export interface SceneAnchor {
  origin: Vec;
  toWorld(local: Vec): Vec;
}
const finite = (p: Point | undefined): p is Point => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);

/** Null means keep the ordinary story subtitles; never jump to an unloaded remote site. */
export function resolveSceneAnchor(id: string, input: SceneAnchorInput): SceneAnchor | null {
  const lake = id === 'lake_lantern_framed';
  if (!lake && id !== 'pro_arrive' && id !== 'pro_mist') return null;
  if (!finite(input.player)) return null;
  const site = lake ? input.lakeSite : input.camp;
  if (!finite(site) || (lake && input.mapId !== 'moontrail')) return null;
  if (Math.hypot(site.x - input.player.x, site.z - input.player.z) > (lake ? 18 : 22)) return null;
  const y = input.heightAt(site.x, site.z);
  if (!Number.isFinite(y)) return null;
  let fx = 0, fz = 1;
  if (lake) {
    const dir = input.lakeForward;
    if (input.worldV === 2 && !finite(dir)) return null;
    if (finite(dir)) {
      const len = Math.hypot(dir.x, dir.z);
      if (!Number.isFinite(len) || len < 1e-6) return null;
      fx = dir.x / len; fz = dir.z / len;
    }
  }
  const origin: Vec = [site.x, y, site.z];
  return {
    origin,
    toWorld: ([x, h, z]) => [site.x + fz * x + fx * z, y + h, site.z - fx * x + fz * z],
  };
}
