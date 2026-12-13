/**
 * Plays the existing hoof bank on the gait clock's footfalls. No new recordings.
 * Surfaces: grass, sand, stone, wood, water, mud — the same set `stepSound(..., 'horse')` already names.
 */
import { clientSurface, type Surface } from '../audio/env.ts';
import { audioEngine } from '../audio/engine.ts';
import { stepSound } from '../audio/steps.ts';

const KNOWN: ReadonlySet<Surface> = new Set(['grass', 'sand', 'stone', 'wood', 'water', 'mud']);

export interface HoofWorld {
  state: { weather?: string; builds?: readonly { id: string; mat?: string; x: number; z: number }[] };
  waterLevel: number;
  heightAt(x: number, z: number): number;
}

export const horseHoofStats = { played: 0, last: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfHorseHoof?: typeof horseHoofStats }).__tfHorseHoof = horseHoofStats;

let source: (() => HoofWorld) | null = null;
export function bindHorseHooves(src: (() => HoofWorld) | null): void {
  source = src;
}

/** Three heights for the print's slope: here, +X and +Z. Null when the probe is not bound. */
export function hoofHeights(x: number, z: number, step = 0.45): { y: number; yx: number; yz: number } | null {
  const world = source?.();
  if (!world) return null;
  return { y: world.heightAt(x, z), yx: world.heightAt(x + step, z), yz: world.heightAt(x, z + step) };
}

/** Ground under a hoof, or null when the world probe is not bound. */
export function hoofSurfaceAt(x: number, z: number): Surface | null {
  const world = source?.();
  if (!world) return null;
  const height = world.heightAt(x, z);
  const slope = Math.max(
    Math.abs(world.heightAt(x + 1, z) - height),
    Math.abs(world.heightAt(x, z + 1) - height),
  );
  return clientSurface({
    x, z,
    inWater: height < world.waterLevel + 0.15,
    height,
    waterLevel: world.waterLevel,
    slope,
    weather: world.state.weather ?? 'clear',
    builds: (world.state.builds ?? []).map((b) => ({ id: b.id, mat: b.mat ?? '', x: b.x, z: b.z })),
  });
}

/** One landing. Silent when the gait clock is off (nothing bound) or the surface has no hoof clip. */
export function playHorseHoof(x: number, y: number, z: number): void {
  const surface = hoofSurfaceAt(x, z);
  if (!surface || !KNOWN.has(surface)) return;
  const world = source?.();
  const height = world ? world.heightAt(x, z) : y;
  const name = stepSound(surface, 'horse');
  if (audioEngine.play(name, { x, y: Number.isFinite(y) ? y : height, z }, 0.62)) {
    horseHoofStats.played++;
    horseHoofStats.last = name;
  }
}
