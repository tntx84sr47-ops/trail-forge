/**
 * WORLD W126 V1-MAP-WOODLAND — the family (v1) map's woods made readable: small tree symbols over each real wood (as on
 * a paper map) and a name for the biggest woods (render/world2/v1-woodland.ts). Drawn on the map base after the
 * brook and before the village labels, so the villages stay on top. RU/EN through the caller's L().
 * W128 V1-WOODS-FOUND: a name shows (with a ✓) only once the family has walked into that wood (W127); before, a «?».
 */
import type { Game } from '@shared/index.ts';
import { V1_WOODLAND, v1Hearts, v1WoodKnown, v1Woodlands, v1WoodsFoundOn, v1WoodTrails } from '../../render/world2/v1-woodland.ts';

/** For specs (window.__tfMapWoodland). */
export const mapWoodland = { woods: 0, named: [] as string[], glyphs: 0, labels: 0, draws: 0, found: [] as string[], unknown: 0, shownIds: [] as string[], giants: 0, trails: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfMapWoodland?: unknown }).__tfMapWoodland = mapWoodland;

/** A tree symbol of about `s` px: a round crown on a short trunk. */
function glyph(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillStyle = 'rgba(70,52,30,0.75)';
  ctx.fillRect(x - s * 0.09, y, s * 0.18, s * 0.42);
  ctx.beginPath();
  ctx.arc(x, y - s * 0.12, s * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(38,92,44,0.82)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - s * 0.1, y - s * 0.22, s * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,196,120,0.55)';
  ctx.fill();
}

export function drawV1Woods(
  ctx: CanvasRenderingContext2D,
  g: Game,
  X: (x: number) => number,
  Z: (z: number) => number,
  k: number,
  side: number,
  L: (ru: string, en: string) => string,
): void {
  const st = g.state;
  const woods = v1Woodlands(st);
  mapWoodland.draws++;
  mapWoodland.woods = woods.length;
  mapWoodland.named = woods.filter((w) => w.name).map((w) => L(w.name![0], w.name![1]));
  mapWoodland.glyphs = 0;
  mapWoodland.labels = 0;
  mapWoodland.found = [];
  mapWoodland.unknown = 0;
  mapWoodland.shownIds = [];
  mapWoodland.giants = 0;
  mapWoodland.trails = 0;
  if (!woods.length) return;
  const cellPx = V1_WOODLAND.gridM * k;
  // a symbol every ~16 px, never denser than one per cell; its size follows the zoom (5..11 px)
  const stride = Math.max(1, Math.round(16 / Math.max(0.1, cellPx)));
  const s = Math.max(5, Math.min(11, cellPx * stride * 0.62));
  const G = V1_WOODLAND.gridM;
  ctx.save();
  // W134: the trails into the woods — a narrower dash than the footpaths (W118), under the tree symbols
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const t of v1WoodTrails(st)) {
    if (t.pts.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(X(t.pts[0]!.x), Z(t.pts[0]!.z));
    for (const q of t.pts) ctx.lineTo(X(q.x), Z(q.z));
    ctx.setLineDash([3, 3.5]);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(70,48,26,0.45)';
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(214,180,128,0.95)';
    ctx.stroke();
    mapWoodland.trails++;
  }
  ctx.setLineDash([]);
  for (const w of woods) {
    for (const c of w.cells) {
      const i = Math.round((c.x + V1_WOODLAND.half) / G - 0.5), j = Math.round((c.z + V1_WOODLAND.half) / G - 0.5);
      // a staggered grid: every stride-th cell, odd rows offset (reads as a wood, not a pattern)
      if (j % stride || (i + (j / stride) % 2 * Math.floor(stride / 2)) % stride) continue;
      if (c.v < 0.7) continue;
      const x = X(c.x), y = Z(c.z);
      if (x < -s || y < -s || x > side + s || y > side + s) continue;
      glyph(ctx, x, y, s);
      mapWoodland.glyphs++;
    }
  }
  // W133: a found wood's giant (W131/W132) as a bigger tree symbol where it really stands
  for (const h of v1Hearts) {
    if (!v1WoodKnown(st.seed, h.id)) continue;
    const x = X(h.x), y = Z(h.z), gs = s * 1.8;
    if (x < -gs || y < -gs || x > side + gs || y > side + gs) continue;
    glyph(ctx, x, y, gs);
    mapWoodland.giants++;
  }
  // the names: italic, dark green on a soft light halo, at the wood's middle
  const fs = Math.max(10, Math.round(side / 44));
  ctx.font = `italic 600 ${fs}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // W128: a wood the family has walked into shows its name and a ✓; one not reached yet shows a quiet «?» badge
  const hide = v1WoodsFoundOn();
  for (const w of woods) {
    if (!w.name) continue;
    const x = X(w.x), y = Z(w.z);
    if (x < 0 || y < 0 || x > side || y > side) continue;
    mapWoodland.shownIds.push(w.id);
    const known = !hide || v1WoodKnown(st.seed, w.id);
    if (!known) {
      const r = Math.max(9, fs * 0.95); // big enough for a child to spot on a phone map
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244,240,214,0.78)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, fs * 0.1);
      ctx.strokeStyle = 'rgba(37,80,42,0.55)';
      ctx.stroke();
      ctx.font = `800 ${Math.round(r * 1.3)}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(37,80,42,0.8)';
      ctx.fillText('?', x, y + r * 0.06);
      ctx.font = `italic 600 ${fs}px system-ui, sans-serif`;
      mapWoodland.unknown++;
      continue;
    }
    const t = L(w.name[0], w.name[1]) + (hide ? ' ✓' : '');
    ctx.lineWidth = Math.max(3, fs * 0.32);
    ctx.strokeStyle = 'rgba(244,240,214,0.85)';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = '#25502a';
    ctx.fillText(t, x, y);
    mapWoodland.labels++;
    if (hide) mapWoodland.found.push(L(w.name[0], w.name[1]));
  }
  ctx.restore();
}
