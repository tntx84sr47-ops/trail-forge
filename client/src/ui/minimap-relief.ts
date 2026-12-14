/**
 * WORLD MAP-REAL-3: the round HUD minimap shows the real terrain. A fine local relief tile (4 m per pixel, a 640 m
 * square around the player: hillshade + contours from shared/world/map-relief.ts), darkened to keep the HUD look so
 * the light marks stay readable, is drawn heading-up under the lake / villages / marks. The tile is rebuilt in the
 * background in 3 ms slices when the player has travelled 100 m from its centre; the old tile keeps drawing meanwhile.
 * hud.ts drawMinimap calls drawMinimapRelief (WORLD hook). ?relief=0 keeps the flat disc.
 */
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { createReliefJob, shadeRelief, type ReliefJob } from '@shared/world/map-relief.ts';

const HALF = 320; // m: minimap range (180) + rebuild drift (100) + margin
const RES = 160; // 4 m per pixel
const DRIFT = 100;
const SLICE_MS = 3;
/** Slices run off animation frames (one every second frame): the build takes a fixed share of each frame, so a slow
 *  device (or a software-GPU test browser) is not crowded by it; it pauses in a background tab. */
function nextSlice(run: () => void): number {
  return requestAnimationFrame(() => {
    timer = requestAnimationFrame(() => run());
  });
}
function cancelSlice(): void {
  cancelAnimationFrame(timer);
}
/** No build in the first seconds after the page loads (the start screen and first frames are busy enough). */
const START_AFTER_MS = 8000;
/** Per-channel gain of the relief under the dark HUD disc (green kept, so it stays the HUD's deep green; the marks are light). */
const GAIN: readonly [number, number, number] = [0.32, 0.42, 0.32];
const LIFT: readonly [number, number, number] = [8, 12, 8];

export const miniReliefStats = { builds: 0, ready: false, cx: 0, cz: 0, slices: 0, enabled: true, tileMean: 0, tileSd: 0 };

type Tile = { canvas: HTMLCanvasElement; cx: number; cz: number; world: string };
let tile: Tile | null = null;
let job: { j: ReliefJob; cx: number; cz: number; world: string; px: Uint8ClampedArray | null; row: number } | null = null;
let timer = 0;
let ctxKey = '';
let hctx: ReturnType<typeof createHeightContext> | null = null;
let enabled: boolean | null = null;

function on(): boolean {
  if (enabled === null) enabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('relief') !== '0';
  miniReliefStats.enabled = enabled;
  return enabled;
}

function startBuild(g: Game, cx: number, cz: number, world: string): void {
  const st = g.state;
  const v = st.worldV === 2 ? 2 : 1;
  const ck = `${st.seed}|${st.mapId}|${v}`;
  if (ck !== ctxKey || !hctx) {
    hctx = createHeightContext(st.seed, st.mapId, v);
    ctxKey = ck;
  }
  const c = hctx;
  cancelSlice();
  const j = createReliefJob((x, z) => g.heightAt(x, z), { minX: cx - HALF, maxX: cx + HALF, minZ: cz - HALF, maxZ: cz + HALF }, RES);
  job = { j, cx, cz, world, px: null, row: 0 };
  const opts = {
    waterLevel: c.waterLevel,
    isWater: (x: number, z: number) => Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius,
    contour: v === 2 ? 10 : 2,
    zFactor: v === 2 ? 2.2 : 4,
    grain: 0,
  };
  const run = (): void => {
    const b = job;
    if (!b || b.j !== j) return;
    miniReliefStats.slices++;
    if (!j.done) {
      if (!j.step(SLICE_MS)) {
        timer = nextSlice(run);
        return;
      }
    }
    if (!b.px) b.px = new Uint8ClampedArray(RES * RES * 4);
    const s0 = performance.now();
    while (b.row < RES && performance.now() - s0 < SLICE_MS) {
      shadeRelief(j.grid, opts, b.px, b.row, b.row + 16);
      b.row += 16;
    }
    if (b.row < RES) {
      timer = nextSlice(run);
      return;
    }
    const px = b.px;
    let sum = 0;
    let sum2 = 0;
    for (let i = 0; i < px.length; i += 4) {
      // dim, keeping the green: it sits in the bronze frame like the old deep-green disc
      px[i] = px[i]! * GAIN[0] + LIFT[0];
      px[i + 1] = px[i + 1]! * GAIN[1] + LIFT[1];
      px[i + 2] = px[i + 2]! * GAIN[2] + LIFT[2];
      const l = 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
      sum += l;
      sum2 += l * l;
    }
    const n = px.length / 4;
    miniReliefStats.tileMean = Math.round(sum / n);
    miniReliefStats.tileSd = Math.round(Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) * 10) / 10;
    const cv = document.createElement('canvas');
    cv.width = cv.height = RES;
    cv.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, RES, RES), 0, 0);
    tile = { canvas: cv, cx: b.cx, cz: b.cz, world: b.world };
    job = null;
    miniReliefStats.builds++;
    miniReliefStats.ready = true;
    miniReliefStats.cx = Math.round(b.cx);
    miniReliefStats.cz = Math.round(b.cz);
  };
  timer = nextSlice(run);
}

/**
 * Draws the relief under the minimap marks (call inside the disc clip, after the background fill). `w` = canvas px,
 * `range` = metres from the centre to the rim scale (the same `scale` as hud.ts: w·0.46 / range).
 */
export function drawMinimapRelief(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  if (!on()) return;
  const st = g.state;
  const p = st.player.position;
  const world = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
  const far = !tile || tile.world !== world || Math.hypot(p.x - tile.cx, p.z - tile.cz) > DRIFT;
  const building = job && job.world === world && Math.hypot(p.x - job.cx, p.z - job.cz) <= DRIFT;
  if (far && !building && performance.now() > START_AFTER_MS) startBuild(g, p.x, p.z, world);
  if (!tile || tile.world !== world) {
    ctx.canvas.dataset.relief = '0';
    return;
  }
  const scale = (w * 0.46) / range;
  const yaw = st.player.yaw;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  ctx.save();
  // the hud.ts heading-up basis: screen = centre + scale · (−dx·cos + dz·sin, −(dx·sin + dz·cos))
  ctx.transform(-scale * cos, -scale * sin, scale * sin, -scale * cos, w / 2, w / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tile.canvas, tile.cx - HALF - p.x, tile.cz - HALF - p.z, 2 * HALF, 2 * HALF);
  ctx.restore();
  ctx.canvas.dataset.relief = '1';
}

if (typeof window !== 'undefined') (window as unknown as { __tfMiniRelief?: unknown }).__tfMiniRelief = miniReliefStats;
