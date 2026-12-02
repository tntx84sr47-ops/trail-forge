import type { MapId } from './types.ts';
import { DAY_SEC } from './building.ts';

/** Florida alternates a rainy (wet) and a dry spell every SEASON_DAYS game days; the wet one comes first. */
export const SEASON_DAYS = 6;

export type Season = 'wet' | 'dry';

export function seasonFor(mapId: MapId, simTime: number): Season {
  if (mapId !== 'florida') return 'dry';
  const day = Math.floor(simTime / DAY_SEC);
  return Math.floor(day / SEASON_DAYS) % 2 === 0 ? 'wet' : 'dry';
}

/** Chance modifier for afternoon thunderstorms. */
export function stormBoost(season: Season): number {
  return season === 'wet' ? 0.25 : -0.2;
}

/** Most visible animal at a distance and in front of the camera, for the photo shot. */
export function photoTarget<T extends { x: number; z: number }>(
  animals: readonly T[],
  px: number,
  pz: number,
  yaw: number,
  maxDist = 32,
  halfAngle = 0.62,
): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  for (const a of animals) {
    const dx = a.x - px;
    const dz = a.z - pz;
    const d = Math.hypot(dx, dz);
    if (d > maxDist || d < 0.5) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
    if (ang <= halfAngle && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}
