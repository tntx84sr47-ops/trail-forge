/**
 * WORLD MAP-REAL: the realistic relief base of the v2 world map (shared/world/map-relief.ts does the maths).
 *
 * The terrain grid is sampled in the background in 3 ms slices (one every 33 ms) (never in one go when the map opens) and cached per
 * world; when it is complete the shaded relief is painted once into an offscreen canvas and `onReady` callbacks fire
 * so the map redraws its cached base. ?relief=0 keeps the old flat region base.
 */
import type { World2Model } from '@shared/world/index.ts';
import { createReliefJob, shadeRelief, type ReliefJob, type Rgb } from '@shared/world/map-relief.ts';

const SLICE_MS = 3;
const GAP_MS = 33; // one slice every other frame at 60 FPS: the game keeps its frame time
const RES = 256;

export const reliefStats = { key: '', rows: 0, slices: 0, readyMs: -1, shadeMs: -1, enabled: true };

function hex(c: string): Rgb {
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

let job: ReliefJob | null = null;
let jobKey = '';
let canvas: HTMLCanvasElement | null = null;
let timer = 0;
let t0 = 0;
const waiting = new Set<() => void>();

export function reliefEnabled(): boolean {
  const on = typeof location === 'undefined' || new URLSearchParams(location.search).get('relief') !== '0';
  reliefStats.enabled = on;
  return on;
}

/**
 * The relief canvas of this world, or null while it is still being built (the build starts on the first call).
 * `regionFill` gives the region colours mixed into the elevation tint; `lake` is the open water disc.
 */
export function reliefCanvas(
  key: string,
  w: World2Model,
  waterLevel: number,
  lake: { x: number; z: number; r: number },
  regionFill: Record<string, string>,
): HTMLCanvasElement | null {
  if (!reliefEnabled()) return null;
  if (key !== jobKey) {
    window.clearTimeout(timer);
    jobKey = key;
    canvas = null;
    job = createReliefJob((x, z) => w.heightAt(x, z), w.bounds, RES);
    reliefStats.key = key;
    reliefStats.rows = 0;
    reliefStats.slices = 0;
    reliefStats.readyMs = -1;
    t0 = performance.now();
    const fills: Record<string, Rgb> = {};
    for (const [id, c] of Object.entries(regionFill)) fills[id] = hex(c);
    const shadeOpts = {
      waterLevel,
      baseAt: (x: number, z: number) => fills[w.regionAt(x, z).id] ?? null,
      isWater: (x: number, z: number) => Math.hypot(x - lake.x, z - lake.z) < lake.r,
    };
    let px: Uint8ClampedArray | null = null;
    let shadeRow = 0;
    reliefStats.shadeMs = 0;
    const run = (): void => {
      if (!job || jobKey !== key) return;
      if (!job.done) {
        const done = job.step(SLICE_MS);
        reliefStats.rows = job.rows;
        reliefStats.slices++;
        if (!done) {
          timer = window.setTimeout(run, GAP_MS);
          return;
        }
      }
      // shade in row slices too (regionAt per pixel would be one ~100 ms block)
      if (!px) px = new Uint8ClampedArray(RES * RES * 4);
      const s0 = performance.now();
      while (shadeRow < RES && performance.now() - s0 < SLICE_MS) {
        shadeRelief(job.grid, shadeOpts, px, shadeRow, shadeRow + 8);
        shadeRow += 8;
      }
      reliefStats.shadeMs += performance.now() - s0;
      reliefStats.slices++;
      if (shadeRow < RES) {
        timer = window.setTimeout(run, GAP_MS);
        return;
      }
      const c = document.createElement('canvas');
      c.width = c.height = RES;
      c.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, RES, RES), 0, 0);
      canvas = c;
      reliefStats.shadeMs = Math.round(reliefStats.shadeMs);
      reliefStats.readyMs = Math.round(performance.now() - t0);
      for (const f of [...waiting]) f();
      waiting.clear();
    };
    timer = window.setTimeout(run, 0);
  }
  return canvas;
}

/** Calls `f` once when the relief being built becomes ready (not called if it is ready already). */
export function onReliefReady(f: () => void): void {
  waiting.add(f);
}

if (typeof window !== 'undefined') (window as unknown as { __tfRelief?: unknown }).__tfRelief = reliefStats;
