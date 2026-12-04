/** T-5 stage 4 (pure, no three): where the G6 village extras stand. Deterministic from ids, never touches the sim. */
import { PROFILE, type Activity, type VillageId } from './g6/village-model';
import type { VillageTier } from '@shared/villages/types.ts';

export const G6_VILLAGE: Readonly<Record<string, VillageId>> = {
  lakeside: 'lakeside',
  forest: 'forest',
  meadow: 'meadow',
  ridge: 'ridge',
};

export const TIER_DENSITY: Record<VillageTier, number> = { camp: 0.5, hamlet: 0.7, village: 0.9, town: 1 };

export interface LifeVillage {
  id: string;
  center: { x: number; z: number };
  radius: number;
  buildings: readonly { x: number; z: number }[];
}
export interface LifePoint {
  x: number;
  z: number;
  yaw: number;
}

export const BUILDING_CLEAR = 3.6;
export const EXTRA_CLEAR = 2.4;
/** Keep-out radius around trees, rocks and other resource nodes. */
export const NODE_CLEAR = 1.8;
export const START_DIST = 55;
export const STOP_DIST = 80;

export function hash01(s: string, i: number, k = 0): number {
  let h = 2166136261 ^ (i * 374761393 + k * 668265263);
  for (let c = 0; c < s.length; c++) h = Math.imul(h ^ s.charCodeAt(c), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export function nearestLifeVillage<T extends LifeVillage>(villages: readonly T[], x: number, z: number, current: string | null): T | null {
  let best: T | null = null;
  let bd = Infinity;
  for (const v of villages) {
    if (!G6_VILLAGE[v.id]) continue;
    const d = Math.hypot(v.center.x - x, v.center.z - z);
    if (d < bd) {
      bd = d;
      best = v;
    }
  }
  if (!best) return null;
  return bd < (current === best.id ? STOP_DIST : START_DIST) ? best : null;
}

/** One entry per job in PROFILE[villageId].jobs; null = no sensible place (e.g. fishing without a shore). */
export function lifePoints(v: LifeVillage, heightAt: (x: number, z: number) => number, waterLevel: number, nodes: readonly { x: number; z: number }[] = []): (LifePoint | null)[] {
  const g6 = G6_VILLAGE[v.id];
  if (!g6) return [];
  const jobs: readonly Activity[] = PROFILE[g6].jobs;
  const placed: LifePoint[] = [];
  const faceCenter = (x: number, z: number) => Math.atan2(v.center.x - x, v.center.z - z);
  const free = (x: number, z: number) =>
    heightAt(x, z) > waterLevel + 0.4 &&
    v.buildings.every((b) => Math.hypot(b.x - x, b.z - z) >= BUILDING_CLEAR) &&
    nodes.every((n) => Math.hypot(n.x - x, n.z - z) >= NODE_CLEAR) &&
    placed.every((p) => Math.hypot(p.x - x, p.z - z) >= EXTRA_CLEAR);
  return jobs.map((job, i) => {
    if (job === 'fish') {
      const a = hash01(v.id, i, 1) * Math.PI * 2;
      for (let r = 4; r <= v.radius + 45; r += 1.5) {
        const sx = v.center.x + Math.sin(a) * r;
        const sz = v.center.z + Math.cos(a) * r;
        if (heightAt(sx, sz) < waterLevel + 0.2) {
          const x = v.center.x + Math.sin(a) * (r - 2.2);
          const z = v.center.z + Math.cos(a) * (r - 2.2);
          if (!free(x, z)) return null;
          const p = { x, z, yaw: Math.atan2(sx - x, sz - z) };
          placed.push(p);
          return p;
        }
      }
      return null;
    }
    const span = Math.max(6, v.radius * 0.6);
    for (let k = 0; k < 40; k++) {
      const a = hash01(v.id, i, 10 + k) * Math.PI * 2;
      const r = 5 + hash01(v.id, i, 100 + k) * span;
      const x = v.center.x + Math.sin(a) * r;
      const z = v.center.z + Math.cos(a) * r;
      if (!free(x, z)) continue;
      const p = { x, z, yaw: faceCenter(x, z) };
      placed.push(p);
      return p;
    }
    return null;
  });
}
