import type { MapId } from './types.ts';

export function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function noise2(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi * 374761 + zi * 668265 + seed);
  const b = hash((xi + 1) * 374761 + zi * 668265 + seed);
  const c = hash(xi * 374761 + (zi + 1) * 668265 + seed);
  const d = hash((xi + 1) * 374761 + (zi + 1) * 668265 + seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, z: number, seed: number): number {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < 5; i++) {
    sum += noise2(x * freq, z * freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export interface HeightContext {
  heightAt: (x: number, z: number) => number;
  waterLevel: number;
  lakeRadius: number;
  lake: { x: number; y: number; z: number };
  camp: { x: number; y: number; z: number };
}

export function createHeightContext(seed: number, mapId: MapId): HeightContext {
  const camp = { x: 0, y: 0, z: 0 };
  const lake = { x: 180, y: 0, z: -120 };

  const heightAt = (x: number, z: number): number => {
    const dx = x - lake.x;
    const dz = z - lake.z;
    const lakeDist = Math.hypot(dx, dz);
    const bowl = Math.max(0, 1 - lakeDist / 95);
    const rolling = (fbm(x * 0.004, z * 0.004, seed) - 0.5) * 28;
    const ridges = (fbm(x * 0.012 + 20, z * 0.012, seed + 3) - 0.5) * 10;
    const florida = mapId === 'florida' ? Math.sin(x * 0.01) * 2 + 1 : 0;
    const base = 8 + rolling + ridges + florida;
    return base - bowl * bowl * 14;
  };

  camp.y = heightAt(camp.x, camp.z);
  lake.y = heightAt(lake.x, lake.z) + 0.2;
  // Lake surface; never above the camp (Florida seeds flooded the camp otherwise) — Claude
  const waterLevel = Math.min(heightAt(lake.x + 70, lake.z) - 1.5, camp.y - 2.5);
  /** Radius of the drawn lake disc (client/src/render/terrain.ts createWater). */
  const lakeRadius = 92;

  return { heightAt, waterLevel, lakeRadius, lake, camp };
}