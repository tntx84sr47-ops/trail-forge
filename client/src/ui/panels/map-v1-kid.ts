/**
 * WORLD W23 — the map of a v1 (family) world: the child's since W23, the adult host's since W31. v1 has no authored world model, so the base is drawn from the
 * terrain itself: shaded ground sampled from the game's heightAt (earthworks included), the lake (water level inside
 * the lake disc), every village with its name and the camp. Drawn once per world / size / language into the panel's
 * offscreen canvas; map-v2.ts blits it and adds the live marks (you, the walk route and its flag).
 */
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { frameView, type MapBox, type MapView } from '@shared/world/map-walk.ts';
import { v1MapWaters } from '@shared/world/v1-map-waters.ts';
import { drawBuildings, drawPlayerBuilds, type BuildHit } from './map-buildings'; // MAP-REAL-17 (-18: the family's own builds)
import { drawV1Waters } from './map-v1-waters'; // W118: brook, ponds, footpaths, crossings
import { drawV1Woods } from './map-v1-woods'; // W126: tree symbols and names over the real woods
import { v1WoodToFind } from '../../render/world2/v1-woodland.ts'; // W129: frame the nearest wood still to find
/** MAP-REAL-18: tap targets of the family's builds on the last drawn close-up (screen px). */
export const kidV1Builds: { hits: BuildHit[] } = { hits: [] };

/** The view of a v1 world: villages, camp and the lake with a margin (the whole ±800 play square is mostly empty). */
export function kidV1View(g: Game): MapView {
  const st = g.state;
  const c = createHeightContext(st.seed, st.mapId, 1);
  return frameView([
    { x: c.lake.x, z: c.lake.z, r: c.lakeRadius },
    { x: st.camp.x, z: st.camp.z, r: 12 },
    ...st.villages.map((v) => ({ x: v.center.x, z: v.center.z, r: 25 })),
    ...v1MapWaters(st, g.heightAt, g.waterLevel).brooks.flatMap((b) => b.pts.filter((_, i) => i % 8 === 0 || i === b.pts.length - 1).map((p) => ({ x: p.x, z: p.z, r: 8 }))), // W118: the whole brook on the map
    ...[v1WoodToFind(st)].filter((w) => w !== null), // W129: the nearest named wood not reached yet (its «?»)
  ]);
}
/** Ground samples per side of the base (128² heightAt calls ≈ a few ms, once). */
const RES = 128;

export function drawKidV1Base(
  ctx: CanvasRenderingContext2D,
  g: Game,
  view: MapView,
  side: number,
  dpr: number,
  villageName: (id: string) => string,
  campLabel: string,
  relief: HTMLCanvasElement | null = null, // MAP-REAL-2: the realistic relief of this view (built in the background)
  plan = false, // MAP-REAL-17: the close-up — real house footprints instead of the 🏘️ sign
  brookLabel = '', // W118: the brook's name on the map
  L: ((ru: string, en: string) => string) | null = null, // W126: the woods' names (RU/EN); null = no woods layer
): void {
  const { cx, cz, half } = view;
  const x0 = cx - half;
  const z0 = cz - half;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if (relief) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(relief, 0, 0, ctx.canvas.width, ctx.canvas.height);
  } else drawFlatShade(ctx, g, view);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = side / (2 * half);
  if (L) drawV1Woods(ctx, g, (x) => (x - x0) * k, (z) => (z - z0) * k, k, side, L); // W126 (under the brook and the labels)
  drawV1Waters(ctx, g, (x) => (x - x0) * k, (z) => (z - z0) * k, k, side, brookLabel); // W118
  labelsV1(ctx, g, x0, z0, side / (2 * half), side, villageName, campLabel, plan);
}

/** The pre-MAP-REAL-2 base: a quick 128² shading (still used until the relief is ready, and with ?relief=0). */
function drawFlatShade(ctx: CanvasRenderingContext2D, g: Game, view: MapView): void {
  const st = g.state;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const { cx, cz, half } = view;
  const x0 = cx - half;
  const z0 = cz - half;
  const cell = (2 * half) / RES;
  const hs = new Float32Array((RES + 1) * (RES + 1));
  for (let j = 0; j <= RES; j++)
    for (let i = 0; i <= RES; i++) hs[j * (RES + 1) + i] = g.heightAt(x0 + i * cell, z0 + j * cell);
  let lo = Infinity;
  let hi = -Infinity;
  for (const h of hs) {
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  const img = ctx.createImageData(RES, RES);
  for (let j = 0; j < RES; j++)
    for (let i = 0; i < RES; i++) {
      const h = hs[j * (RES + 1) + i]!;
      const x = x0 + (i + 0.5) * cell;
      const z = z0 + (j + 0.5) * cell;
      const o = (j * RES + i) * 4;
      const wet = Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius && h < c.waterLevel;
      if (wet) {
        img.data[o] = 92;
        img.data[o + 1] = 150;
        img.data[o + 2] = 196;
      } else {
        // light from the north-west: brighter on slopes facing it
        const dx = hs[j * (RES + 1) + i + 1]! - h;
        const dz = hs[(j + 1) * (RES + 1) + i]! - h;
        const shade = Math.max(0.72, Math.min(1.18, 1 - (dx + dz) / (cell * 1.4)));
        const t = (h - lo) / Math.max(1, hi - lo); // low meadow green → high stone grey
        const r = (150 + t * 50) * shade;
        const gg = (178 - t * 10) * shade;
        const b = (110 + t * 60) * shade;
        img.data[o] = Math.min(255, r);
        img.data[o + 1] = Math.min(255, gg);
        img.data[o + 2] = Math.min(255, b);
      }
      img.data[o + 3] = 255;
    }
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = RES;
  tmp.getContext('2d')!.putImageData(img, 0, 0);
  ctx.drawImage(tmp, 0, 0, ctx.canvas.width, ctx.canvas.height);
}

function labelsV1(
  ctx: CanvasRenderingContext2D,
  g: Game,
  x0: number,
  z0: number,
  k: number,
  side: number,
  villageName: (id: string) => string,
  campLabel: string,
  plan = false,
): void {
  const st = g.state;
  const X = (x: number) => (x - x0) * k;
  const Z = (z: number) => (z - z0) * k;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fs = Math.max(11, Math.round(side / 34));
  const label = (text: string, x: number, y: number) => {
    ctx.font = `700 ${fs}px system-ui`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,248,230,.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#3d2a12';
    ctx.fillText(text, x, y);
  };
  kidV1Builds.hits = plan ? drawPlayerBuilds(ctx, st.builds ?? [], X, Z, k, side) : []; // MAP-REAL-18: camp, walls, roofs under the village plan
  const drawn = plan ? drawBuildings(ctx, st.villages.flatMap((v) => v.buildings), X, Z, k) : 0; // MAP-REAL-17
  for (const v of st.villages) {
    const x = X(v.center.x);
    const y = Z(v.center.z);
    if (drawn) {
      // MAP-REAL-17: the name below the lowest roof of the plan
      let d = fs + 2;
      for (const b of v.buildings) d = Math.max(d, Z(b.z) - y + 3.5 * k + fs * 0.8);
      label(villageName(v.id), x, y + Math.min(d, 80));
      continue;
    }
    ctx.font = `${fs + 6}px system-ui`;
    ctx.fillText('🏘️', x, y);
    label(villageName(v.id), x, y + fs + 2);
  }
  ctx.font = `${fs + 4}px system-ui`;
  ctx.fillText('⛺', X(st.camp.x), Z(st.camp.z));
  label(campLabel, X(st.camp.x), Z(st.camp.z) + fs + 1);
}

/**
 * W34 (S-f7f82dc): the screen boxes of the camp and village icons + names drawn by drawKidV1Base (same metrics), so
 * the live "You" label can keep off them.
 */
export function kidV1LabelBoxes(
  g: Game,
  view: MapView,
  side: number,
  villageName: (id: string) => string,
  campLabel: string,
): MapBox[] {
  const st = g.state;
  const k = side / (2 * view.half);
  const X = (x: number) => (x - view.cx + view.half) * k;
  const Z = (z: number) => (z - view.cz + view.half) * k;
  const fs = Math.max(11, Math.round(side / 34));
  const out: MapBox[] = [];
  const add = (x: number, y: number, iconPx: number, text: string, dy: number) => {
    out.push({ x0: x - iconPx / 2, y0: y - iconPx / 2, x1: x + iconPx / 2, y1: y + iconPx / 2 });
    const w = text.length * fs * 0.62 + 6; // bold system-ui ≈ 0.6 em a letter, + the stroke
    out.push({ x0: x - w / 2, y0: y + dy - fs / 2 - 2, x1: x + w / 2, y1: y + dy + fs / 2 + 2 });
  };
  for (const v of st.villages) add(X(v.center.x), Z(v.center.z), fs + 6, villageName(v.id), fs + 2);
  add(X(st.camp.x), Z(st.camp.z), fs + 4, campLabel, fs + 1);
  return out;
}
