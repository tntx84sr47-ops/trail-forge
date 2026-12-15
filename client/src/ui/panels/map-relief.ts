/**
 * WORLD MAP-REAL: the realistic relief base of the world map — v2 (whole world) and, since MAP-REAL-2, the v1 family
 * map (its framed view) — shared/world/map-relief.ts does the maths.
 *
 * The terrain grid is sampled in the background in 3 ms slices (one every 33 ms) (never in one go when the map opens) and cached per
 * world; when it is complete the shaded relief is painted once into an offscreen canvas and `onReady` callbacks fire
 * so the map redraws its cached base. ?relief=0 keeps the old flat region base.
 */
import type { World2Model } from '@shared/world/index.ts';
import { createReliefJob, shadeRelief, type ReliefJob, type Rgb, type ShadeOpts } from '@shared/world/map-relief.ts';

const SLICE_MS = 3;
/** MAP-REAL-7: ?bgfast=1 (e2e only) runs the build in long back-to-back slices, so a ~2 FPS software-GPU test browser
 *  finishes a 512² relief in seconds; the product path stays in 3 ms slices every second frame. */
const BG_FAST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bgfast') === '1';
const sliceMs = (): number => (BG_FAST ? 40 : SLICE_MS);
/** Slices run off animation frames (one every second frame): the build takes a fixed share of each frame, so a slow
 *  device (or a software-GPU test browser) is not crowded by it; it pauses in a background tab. */
function nextSlice(run: () => void): number {
  if (BG_FAST) return window.setTimeout(run, 0);
  return requestAnimationFrame(() => {
    timer = requestAnimationFrame(() => run());
  });
}
function cancelSlice(): void {
  cancelAnimationFrame(timer);
  clearTimeout(timer);
}
/** No build in the first seconds after the page loads (the start screen and first frames are busy enough). */
const START_AFTER_MS = 8000;
/** Default relief size; MAP-REAL-7: the zoomed v2 map asks for 512². */
export const RES = 256;
export const RES_ZOOM = 512;

export const reliefStats = { key: '', rows: 0, slices: 0, readyMs: -1, shadeMs: -1, enabled: true, woodsPx: 0, res: 0 };

function hex(c: string): Rgb {
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

let job: ReliefJob | null = null;
let jobKey = '';
let timer = 0;
let t0 = 0;
const waiting = new Set<() => void>();
/** Finished reliefs by key (a family switching between its v1 and v2 world keeps both). */
const done = new Map<string, HTMLCanvasElement>();

export function reliefEnabled(): boolean {
  const on = typeof location === 'undefined' || new URLSearchParams(location.search).get('relief') !== '0';
  reliefStats.enabled = on;
  return on;
}

/** MAP-REAL-5: ?woods=0 keeps the relief without the woodland (for comparison shots). */
function woodsOn(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('woods') !== '0';
}

/** Counts the pixels that show woods (for the e2e). */
function countWoods(f?: (x: number, z: number) => number): ((x: number, z: number) => number) | undefined {
  if (!f) return undefined;
  return (x, z) => {
    const v = f(x, z);
    if (v > 0) reliefStats.woodsPx++;
    return v;
  };
}

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/**
 * The finished relief for `key`, or null while it is built in the background (started by the first call; a call with
 * another key replaces the build in progress, finished ones stay cached).
 */
function relief(key: string, heightAt: (x: number, z: number) => number, bounds: Bounds, shade: () => ShadeOpts, res = RES): HTMLCanvasElement | null {
  if (!reliefEnabled()) return null;
  const have = done.get(key);
  if (have) return have;
  if (key === jobKey) return null;
  if (performance.now() < START_AFTER_MS) return null; // the map's 3 s prewarm starts it a little later
  cancelSlice();
  jobKey = key;
  job = createReliefJob(heightAt, bounds, res);
  reliefStats.res = res;
  reliefStats.key = key;
  reliefStats.rows = 0;
  reliefStats.slices = 0;
  reliefStats.readyMs = -1;
  reliefStats.shadeMs = 0;
  reliefStats.woodsPx = 0;
  t0 = performance.now();
  const shadeOpts = shade();
  let px: Uint8ClampedArray | null = null;
  let shadeRow = 0;
  const run = (): void => {
    if (!job || jobKey !== key) return;
    if (!job.done) {
      const fin = job.step(sliceMs());
      reliefStats.rows = job.rows;
      reliefStats.slices++;
      if (!fin) {
        timer = nextSlice(run);
        return;
      }
    }
    // shade in row slices too (regionAt per pixel would be one ~100 ms block)
    if (!px) px = new Uint8ClampedArray(res * res * 4);
    const s0 = performance.now();
    while (shadeRow < res && performance.now() - s0 < sliceMs()) {
      // MAP-REAL-5: 4 rows at a time (the woods check, once per 2 × 2 pixels), so a slice stays near SLICE_MS
      shadeRelief(job.grid, shadeOpts, px, shadeRow, shadeRow + 4);
      shadeRow += 4;
    }
    reliefStats.shadeMs += performance.now() - s0;
    reliefStats.slices++;
    if (shadeRow < res) {
      timer = nextSlice(run);
      return;
    }
    const c = document.createElement('canvas');
    c.width = c.height = res;
    c.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, res, res), 0, 0);
    if (done.size >= 6) done.delete(done.keys().next().value!); // MAP-REAL-14: + close-up windows
    done.set(key, c);
    jobKey = '';
    job = null;
    reliefStats.shadeMs = Math.round(reliefStats.shadeMs);
    reliefStats.readyMs = Math.round(performance.now() - t0);
    for (const f of [...waiting]) f();
    waiting.clear();
  };
  timer = nextSlice(run);
  return null;
}

/**
 * v2: the relief of the whole world square. `regionFill` gives the region colours mixed into the elevation tint;
 * `lake` is the open water disc.
 */
export function reliefCanvas(
  key: string,
  w: World2Model,
  waterLevel: number,
  lake: { x: number; z: number; r: number },
  regionFill: Record<string, string>,
  woodsAt?: (x: number, z: number) => number,
  res = RES,
): HTMLCanvasElement | null {
  return relief(`v2|${key}${res === RES ? '' : `|${res}`}`, (x, z) => w.heightAt(x, z), w.bounds, () => {
    const fills: Record<string, Rgb> = {};
    for (const [id, c] of Object.entries(regionFill)) fills[id] = hex(c);
    return {
      waterLevel,
      baseAt: (x: number, z: number) => fills[w.regionAt(x, z).id] ?? null,
      isWater: (x: number, z: number) => Math.hypot(x - lake.x, z - lake.z) < lake.r,
      woodsAt: woodsOn() ? countWoods(woodsAt) : undefined, // MAP-REAL-5
    };
  }, res);
}

/**
 * MAP-REAL-14: the v2 relief of a close-up window (centre ± half): same shading as the world relief, at the window's own
 * scale (~1.6 m per pixel for a 400 m window). The canvas carries its square in `dataset.win`.
 */
export function reliefCanvasWindow(
  key: string,
  w: World2Model,
  view: { cx: number; cz: number; half: number },
  waterLevel: number,
  lake: { x: number; z: number; r: number },
  regionFill: Record<string, string>,
  woodsAt?: (x: number, z: number) => number,
  res = RES,
): HTMLCanvasElement | null {
  const b = { minX: view.cx - view.half, maxX: view.cx + view.half, minZ: view.cz - view.half, maxZ: view.cz + view.half };
  const c = relief(`v2w|${key}|${view.cx},${view.cz},${view.half}|${res}`, (x, z) => w.heightAt(x, z), b, () => {
    const fills: Record<string, Rgb> = {};
    for (const [id, f] of Object.entries(regionFill)) fills[id] = hex(f);
    return {
      waterLevel,
      baseAt: (x: number, z: number) => fills[w.regionAt(x, z).id] ?? null,
      isWater: (x: number, z: number) => Math.hypot(x - lake.x, z - lake.z) < lake.r,
      woodsAt: woodsOn() ? countWoods(woodsAt) : undefined,
    };
  }, res);
  if (c) c.dataset.win = JSON.stringify(b);
  return c;
}

/**
 * MAP-REAL-2, v1 (the family world): the relief of the framed view square (centre ± half), from the game's heightAt
 * (earthworks as they are when it is built), no regions in v1: elevation tint only.
 */
export function reliefCanvasV1(
  key: string,
  heightAt: (x: number, z: number) => number,
  view: { cx: number; cz: number; half: number },
  waterLevel: number,
  lake: { x: number; z: number; r: number },
  woodsAt?: (x: number, z: number) => number,
): HTMLCanvasElement | null {
  const b = { minX: view.cx - view.half, maxX: view.cx + view.half, minZ: view.cz - view.half, maxZ: view.cz + view.half };
  return relief(`v1|${key}`, heightAt, b, () => ({
    waterLevel,
    isWater: (x: number, z: number) => Math.hypot(x - lake.x, z - lake.z) < lake.r,
    // a v1 world is gentle (~25 m from lake bed to hilltop over the view): finer contours (index line every 10 m)
    // and more vertical exaggeration, so its hills read like the v2 ones
    contour: 2,
    zFactor: 4,
    woodsAt: woodsOn() ? countWoods(woodsAt) : undefined, // MAP-REAL-9: the family world's woods and glades
  }));
}

/** Calls `f` once when the relief being built becomes ready (not called if it is ready already). */
export function onReliefReady(f: () => void): void {
  waiting.add(f);
}

if (typeof window !== 'undefined') (window as unknown as { __tfRelief?: unknown }).__tfRelief = reliefStats;
