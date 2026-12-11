/** Visual-only framing for the L2 authored scenes. No quest or camera-clock ownership. */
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
  /** Authoritative existing story.sites; do not fabricate a missing spot. */
  storySites?: { lantern?: Point; marta?: Point; bridge?: Point; shore?: Point };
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
  const campScene = id === 'pro_arrive' || id === 'pro_mist';
  const crossroads = id === 'crossroads_lantern_framed';
  const river = id === 'ch1_marta_meet' || id === 'ch1_night';
  const shore = id === 'ch2_lantern_bottom';
  if (!lake && !campScene && !crossroads && !river && !shore) return null;
  if (!finite(input.player)) return null;
  const site = lake ? input.lakeSite : campScene ? input.camp : crossroads ? input.storySites?.lantern
    : river ? input.storySites?.marta : input.storySites?.shore;
  if (!finite(site) || (!campScene && input.mapId !== 'moontrail')) return null;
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
  // +Z is the near side: toward camp at the crossroads/shore, away from the bridge at Marta's site.
  if (crossroads || river || shore) {
    const reference = river ? input.storySites?.bridge : input.camp;
    if (!finite(reference)) return null;
    const dx = river ? site.x - reference.x : reference.x - site.x;
    const dz = river ? site.z - reference.z : reference.z - site.z;
    const len = Math.hypot(dx, dz);
    if (!Number.isFinite(len) || len < 1e-6) return null;
    fx = dx / len; fz = dz / len;
  }
  const origin: Vec = [site.x, y, site.z];
  return {
    origin,
    toWorld: ([x, h, z]) => [site.x + fz * x + fx * z, y + h, site.z - fx * x + fz * z],
  };
}
