/**
 * WORLD MAP-REAL-3: the round HUD minimap shows the real terrain. A fine local relief tile (4 m per pixel, a 640 m
 * square around the player: hillshade + contours from shared/world/map-relief.ts), darkened to keep the HUD look so
 * the light marks stay readable, is drawn heading-up under the lake / villages / marks. The tile is rebuilt in the
 * background in 3 ms slices when the player has travelled 100 m from its centre; the old tile keeps drawing meanwhile.
 * hud.ts drawMinimap calls drawMinimapRelief (WORLD hook). ?relief=0 keeps the flat disc.
 */
import { drawBridges, type MapBridge } from './panels/map-bridges'; // MAP-REAL-30
import { trackRoadWet } from './panels/map-road-wet'; // MAP-REAL-32
import { cartRoadKeys } from '@shared/world/caravan-route.ts'; // MAP-REAL-32
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { CARTO_BRIDGE, CARTO_RIVER, CARTO_ROAD, cartoMarkAt, createReliefJob, shadeRelief, type ReliefJob } from '@shared/world/map-relief.ts';
import { getLocale } from '../i18n';
import { treeCtx } from '@shared/world/region-trees.ts'; // MAP-REAL-6
import { coarseWoods, woodsCoverAt } from '@shared/world/map-woods.ts'; // MAP-REAL-6 (+10 v1; W126: v1 through v1MapWoodsAt)
import { v1MapWoodsAt, v1TreesVersion } from '../render/world2/v1-countryside-env.ts'; // ==== WORLD ==== W125 V1-MAP-WOODS
import { drawFarm, farmFor, mapFieldsStats } from './panels/map-fields'; // MAP-REAL-11
import { drawHomes, homesFor, mapHomesStats } from './panels/map-homesteads'; // MAP-REAL-13
import { drawLightStar, drawMangroves, mapPlacesStats, placesFor } from './panels/map-places'; // MAP-REAL-12
import { drawPlayerBuilds, drawWornRings, MAP_REPAIR_EVENT, mapBuilds, repairTargets, type MapRepairDetail } from './panels/map-buildings'; // MAP-REAL-20 (-21: chip tap)
import { drawV1WatersMini } from './panels/map-v1-waters'; // W118b

const HALF = 320; // m: minimap range (180) + rebuild drift (100) + margin
const RES = 160; // 4 m per pixel
const DRIFT = 100;
const SLICE_MS = 3;
/** MAP-REAL-10: ?bgfast=1 (e2e only): long back-to-back slices, as in map-relief.ts. */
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
/** Per-channel gain of the relief under the dark HUD disc (green kept, so it stays the HUD's deep green; the marks are light). */
const GAIN: readonly [number, number, number] = [0.32, 0.42, 0.32];
const LIFT: readonly [number, number, number] = [8, 12, 8];

export const miniReliefStats = { bridges: 0, chip: [0, 0, 0, 0] as number[], chipTaps: 0, camp: 0, campWorn: 0, builds: 0, ready: false, cx: 0, cz: 0, slices: 0, enabled: true, tileMean: 0, tileSd: 0, roadPx: 0, riverPx: 0, north: '', woodsPx: 0 };

/** MAP-REAL-4: trail / river / bridge colours on the dim tile (bright enough to read, softer than the marks). */
const CARTO_RGB: Record<number, readonly [number, number, number]> = {
  [CARTO_ROAD]: [176, 140, 92],
  [CARTO_RIVER]: [70, 140, 176],
  [CARTO_BRIDGE]: [150, 112, 70],
};

type Tile = { canvas: HTMLCanvasElement; cx: number; cz: number; world: string };
let tile: Tile | null = null;
let job: { j: ReliefJob; cx: number; cz: number; world: string; px: Uint8ClampedArray | null; mask: Uint8Array | null; row: number } | null = null;
let timer = 0;
let ctxKey = '';
let hctx: ReturnType<typeof createHeightContext> | null = null;
let wctx: ReturnType<typeof treeCtx> | null = null; // MAP-REAL-6: tree placement context of this world (v2)
let enabled: boolean | null = null;
let tileTrees = '', jobTrees = ''; // ==== WORLD ==== W125: the v1 trees version the tile / the job was drawn with

function on(): boolean {
  if (enabled === null) enabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('relief') !== '0';
  miniReliefStats.enabled = enabled;
  return enabled;
}

function startBuild(g: Game, cx: number, cz: number, world: string): void {
  const st = g.state;
  jobTrees = st.worldV === 2 ? '' : v1TreesVersion(); // ==== WORLD ==== W125
  const v = st.worldV === 2 ? 2 : 1;
  const ck = `${st.seed}|${st.mapId}|${v}`;
  if (ck !== ctxKey || !hctx) {
    hctx = createHeightContext(st.seed, st.mapId, v);
    ctxKey = ck;
    wctx = v === 2 ? treeCtx(st.seed, hctx, st.villages.map((vl) => ({ center: vl.center, radius: vl.radius }))) : null;
  }
  const c = hctx;
  cancelSlice();
  const j = createReliefJob((x, z) => g.heightAt(x, z), { minX: cx - HALF, maxX: cx + HALF, minZ: cz - HALF, maxZ: cz + HALF }, RES);
  job = { j, cx, cz, world, px: null, mask: null, row: 0 };
  const w2 = v === 2 ? c.world2 ?? null : null; // MAP-REAL-4: v2 has trails and rivers (v1 has neither)
  const wc = wctx;
  const woodsOff = typeof location !== 'undefined' && new URLSearchParams(location.search).get('woods') === '0';
  // MAP-REAL-10: the family (v1) world shows its own woods and glades (same rule as its forest and its map)
  const woods = woodsOff
    ? null
    : wc
      ? coarseWoods((x, z) => woodsCoverAt(wc, x, z), j.grid.cell * 2)
      : v === 1
        ? coarseWoods(v1MapWoodsAt(st, (hx, hz) => g.heightAt(hx, hz)), j.grid.cell * 2) // W125/W126: the woods that stand
        : null;
  miniReliefStats.woodsPx = 0;
  const opts = {
    waterLevel: c.waterLevel,
    isWater: (x: number, z: number) => Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius,
    contour: v === 2 ? 10 : 2,
    zFactor: v === 2 ? 2.2 : 4,
    grain: 0,
    // MAP-REAL-6: the same woods as the world map (once per 2 × 2 pixels), so Old Pinewood looks wooded here too
    woodsAt: woods ? (x: number, z: number) => {
      const wv = woods(x, z);
      if (wv > 0) miniReliefStats.woodsPx++;
      return wv;
    } : undefined,
  };
  const run = (): void => {
    const b = job;
    if (!b || b.j !== j) return;
    miniReliefStats.slices++;
    if (!j.done) {
      if (!j.step(sliceMs())) {
        timer = nextSlice(run);
        return;
      }
    }
    if (!b.px) b.px = new Uint8ClampedArray(RES * RES * 4);
    if (!b.mask) b.mask = new Uint8Array(RES * RES);
    const s0 = performance.now();
    const cell = j.grid.cell;
    // MAP-REAL-32: cart roads (MAP-REAL-31) a pixel wider than foot trails on the disc
    const carts = w2 ? cartRoadKeys(st.villages) : null;
    const cartRoadAt = (x: number, zz: number) => {
      const r = w2!.roadAt(x, zz);
      return r && carts?.has(r.road.id) ? { d: r.d, road: { halfWidth: r.road.halfWidth + cell * 0.5, surface: r.road.surface } } : r;
    };
    while (b.row < RES && performance.now() - s0 < sliceMs()) {
      shadeRelief(j.grid, opts, b.px, b.row, b.row + 8);
      if (w2) {
        for (let jj = b.row; jj < Math.min(RES, b.row + 8); jj++) {
          const z = j.grid.minZ + (jj + 0.5) * cell;
          for (let i = 0; i < RES; i++) b.mask[jj * RES + i] = cartoMarkAt(cartRoadAt, (x, zz) => w2.riverAt(x, zz), j.grid.minX + (i + 0.5) * cell, z, cell);
        }
      }
      b.row += 8;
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
    // MAP-REAL-4: trails, rivers and bridges on top of the dimmed ground (after the dim, so they stay readable)
    let roads = 0;
    let rivers = 0;
    const mask = b.mask!;
    for (let k = 0; k < mask.length; k++) {
      const m = mask[k]!;
      if (!m) continue;
      const rgb = CARTO_RGB[m]!;
      const o = k * 4;
      px[o] = px[o]! * 0.25 + rgb[0] * 0.75;
      px[o + 1] = px[o + 1]! * 0.25 + rgb[1] * 0.75;
      px[o + 2] = px[o + 2]! * 0.25 + rgb[2] * 0.75;
      if (m === CARTO_RIVER) rivers++;
      else roads++;
    }
    miniReliefStats.roadPx = roads;
    miniReliefStats.riverPx = rivers;
    const n = px.length / 4;
    miniReliefStats.tileMean = Math.round(sum / n);
    miniReliefStats.tileSd = Math.round(Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) * 10) / 10;
    const cv = document.createElement('canvas');
    cv.width = cv.height = RES;
    cv.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, RES, RES), 0, 0);
    // MAP-REAL-11: the Meadow fields and the mill on the tile (v2), drawn dim like the rest of the HUD disc
    if (v === 2) {
      const farm = farmFor(st.seed, st.mapId, st.worldV);
      const cell = j.grid.cell;
      const tx = (x: number) => (x - j.grid.minX) / cell;
      const tz = (z: number) => (z - j.grid.minZ) / cell;
      const near = { fields: farm.fields.filter((f) => Math.abs(f.x - b.cx) < HALF + 40 && Math.abs(f.z - b.cz) < HALF + 40), mill: farm.mill };
      mapFieldsStats.mini = drawFarm(cv.getContext('2d')!, near, tx, tz, 1 / cell, true);
      const lm = placesFor(st); // MAP-REAL-12: the mangrove belt and the lighthouse on the tile
      const near2 = (p: { x: number; z: number }) => Math.abs(p.x - b.cx) < HALF + 20 && Math.abs(p.z - b.cz) < HALF + 20;
      mapHomesStats.mini = drawHomes(cv.getContext('2d')!, homesFor(st), tx, tz, 1 / cell, true); // MAP-REAL-13: village gardens + walls
      mapPlacesStats.mini = drawMangroves(cv.getContext('2d')!, lm.mangroves.filter(near2), tx, tz, 1 / cell, true);
      if (lm.light && near2(lm.light)) { drawLightStar(cv.getContext('2d')!, tx(lm.light.x), tz(lm.light.z), 7); mapPlacesStats.mini++; }
    } else drawV1WatersMini(cv.getContext('2d')!, g, (x) => (x - j.grid.minX) / j.grid.cell, (z) => (z - j.grid.minZ) / j.grid.cell, 1 / j.grid.cell); // W118b: the family brook + footpaths
    tile = { canvas: cv, cx: b.cx, cz: b.cz, world: b.world };
    tileTrees = jobTrees; // ==== WORLD ==== W125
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
  const st = g.state;
  trackRoadWet(st.weather, performance.now() / 1000); // MAP-REAL-32: the roads soak and dry with the weather, map open or not
  if (!on()) return;
  const p = st.player.position;
  const world = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
  const tv = st.worldV === 2 ? '' : v1TreesVersion(); // ==== WORLD ==== W125: a newly placed v1 forest redraws the tile (the old one stays shown meanwhile)
  const far = !tile || tile.world !== world || Math.hypot(p.x - tile.cx, p.z - tile.cz) > DRIFT || tileTrees !== tv;
  const building = job && job.world === world && Math.hypot(p.x - job.cx, p.z - job.cz) <= DRIFT && jobTrees === tv;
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
  drawCamp(ctx, st, range); // MAP-REAL-20: still in the heading-up world basis (1 unit = 1 m)
  drawMiniBridges(ctx, st, range); // MAP-REAL-30: the bridge decks, so a crossing ahead shows where to cross
  ctx.restore();
  ctx.canvas.dataset.relief = '1';
  drawNorth(ctx, w, yaw);
  drawRepairChip(ctx, st, w, range);
}

/**
 * MAP-REAL-20: the family's camp on the HUD disc — the same footprints as the map close-up (MAP-REAL-18), at their real spots,
 * drawn twice their size so home reads as a small brown block with its roofs; worn pieces get a thin red ring. Drawn in metres
 * round you.
 */
function drawCamp(ctx: CanvasRenderingContext2D, st: Game['state'], range: number): void {
  const p = st.player.position;
  const R = range * 1.2; // a square a little past the rim
  const X = (x: number) => x - p.x + R;
  const Z = (z: number) => z - p.z + R;
  ctx.translate(-R, -R);
  // a pale trodden yard under the camp, so the cluster stands off the dark woods and the HUD's resource dots
  ctx.fillStyle = 'rgba(232,214,168,.6)';
  ctx.beginPath();
  for (const b of mapBuilds(st.builds ?? [])) {
    const x = X(b.x), z = Z(b.z);
    if (x < 0 || z < 0 || x > 2 * R || z > 2 * R) continue;
    ctx.moveTo(x + 7, z);
    ctx.arc(x, z, 7, 0, Math.PI * 2);
  }
  ctx.fill();
  // pieces at twice their size round their own spot (positions stay true): at ~0.4 px/m a real 2 m floor is under one px,
  // doubled the house reads as one roofed block among the resource dots
  const hits = drawPlayerBuilds(ctx, st.builds ?? [], X, Z, 2, 2 * R, false);
  const worn = drawWornRings(ctx, st.builds ?? [], X, Z, 1, 2 * R, performance.now() / 1000);
  ctx.translate(R, R);
  miniReliefStats.camp = hits.length;
  miniReliefStats.campWorn = worn;
  ctx.canvas.dataset.camp = String(hits.length);
}

/**
 * MAP-REAL-30: the v2 bridge decks (World2Model.bridges, the ones the 3D world lays) on the HUD disc — like the camp, at
 * twice their size round their true spot so a 12 m deck reads as a small plank bar across the blue river line.
 */
function drawMiniBridges(ctx: CanvasRenderingContext2D, st: Game['state'], range: number): void {
  const list = st.worldV === 2 ? (hctx?.world2?.bridges as readonly MapBridge[] | undefined) ?? [] : [];
  const p = st.player.position;
  const R = range * 1.2;
  ctx.translate(-R, -R);
  const hits = list.length ? drawBridges(ctx, list, (x) => x - p.x + R, (z) => z - p.z + R, 2, 2 * R, false) : [];
  ctx.translate(R, R);
  miniReliefStats.bridges = hits.length;
  ctx.canvas.dataset.bridges = String(hits.length);
}

/** MAP-REAL-20: «🔧 N» at the foot of the disc while pieces within sight of the minimap need repair. */
function drawRepairChip(ctx: CanvasRenderingContext2D, st: Game['state'], w: number, range: number): void {
  const p = st.player.position;
  const n = repairTargets(st, p, range).length; // MAP-REAL-23: + damaged village buildings (help the village)
  ctx.canvas.dataset.repair = String(n);
  miniReliefStats.chip = [0, 0, 0, 0];
  if (!n) return;
  chipState = st;
  hookChipTap(ctx.canvas, range);
  const text = `🔧 ${n}`;
  ctx.save();
  ctx.font = `800 ${Math.round(w * 0.075)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const x = w / 2;
  // the chip sits at the foot of the disc, or at its head when the turning «N» comes round to the foot (facing south)
  const ny = w / 2 + Math.cos(st.player.yaw) * w * 0.315;
  const y = Math.abs(ny - w * 0.78) < w * 0.12 ? w * 0.27 : w * 0.78; // 0.27: clear of the rim's top plate
  const h = w * 0.1;
  ctx.fillStyle = 'rgba(150,40,30,.88)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - tw / 2 - 6, y - h / 2, tw + 12, h, h / 2);
  else ctx.rect(x - tw / 2 - 6, y - h / 2, tw + 12, h);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
  miniReliefStats.chip = [x - tw / 2 - 6, y - h / 2, x + tw / 2 + 6, y + h / 2].map(Math.round);
}

/**
 * MAP-REAL-21: a tap on the «🔧 N» chip opens the world map at the ×8 home step on the nearest worn piece (its card shown).
 * The world map's round opener (#mapV2Open, map-v2.ts) lies over the disc and asks `chipTapAt` first; where there is no
 * opener (a v1 adult at the selected village) our capture listener on the disc's wrapper runs before the HUD's own tap.
 * A tap anywhere else on the disc works as before.
 */
let chipHooked: HTMLCanvasElement | null = null;
let chipRange = 180;
let chipState: Game['state'] | null = null;
/** The worn piece the chip points at when (clientX, clientY) is on the chip (a finger-sized margin round it), else null. */
export function chipTapAt(clientX: number, clientY: number): MapRepairDetail | null {
  const cv = chipHooked;
  const [x0, y0, x1, y1] = miniReliefStats.chip as [number, number, number, number];
  if (!cv || x1 <= x0 || !cv.isConnected) return null;
  const r = cv.getBoundingClientRect();
  const sx = cv.width / Math.max(1, r.width);
  const px = (clientX - r.left) * sx;
  const py = (clientY - r.top) * sx;
  const pad = 8 * sx; // CSS px of slack round a small chip
  if (px < x0 - pad || px > x1 + pad || py < y0 - pad || py > y1 + pad) return null;
  const st = chipState;
  const t = st ? repairTargets(st, st.player.position, chipRange)[0] : undefined;
  if (!t) return null;
  miniReliefStats.chipTaps++;
  return t;
}
function hookChipTap(cv: HTMLCanvasElement, range: number): void {
  chipRange = range;
  if (chipHooked === cv) return;
  chipHooked = cv;
  const host = (cv.closest('.minimap-wrap') as HTMLElement | null) ?? cv;
  host.addEventListener('pointerdown', (e) => {
    const d = chipTapAt(e.clientX, e.clientY);
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // not the HUD's collapse tap
    window.dispatchEvent(new CustomEvent<MapRepairDetail>(MAP_REPAIR_EVENT, { detail: d }));
  }, { capture: true });
}

/**
 * MAP-REAL-4: a small north letter inside the bronze rim («С» / "N"), turning with the heading-up minimap. North is −z
 * (the map's up, shared/math.ts), so on screen it sits at centre + R·(−sin yaw, cos yaw).
 */
function drawNorth(ctx: CanvasRenderingContext2D, w: number, yaw: number): void {
  const r = w * 0.315; // inside the frame's inner edge
  const x = w / 2 - Math.sin(yaw) * r;
  const y = w / 2 + Math.cos(yaw) * r;
  const letter = getLocale() === 'ru' ? 'С' : 'N';
  ctx.save();
  ctx.font = `800 ${Math.round(w * 0.075)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20,30,20,.85)';
  ctx.strokeText(letter, x, y);
  ctx.fillStyle = '#f2e3b8';
  ctx.fillText(letter, x, y);
  ctx.restore();
  miniReliefStats.north = `${letter}@${Math.round(x)},${Math.round(y)}`;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMiniRelief?: unknown }).__tfMiniRelief = miniReliefStats;
