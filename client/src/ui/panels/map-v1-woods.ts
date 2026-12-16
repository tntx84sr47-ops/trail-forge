/**
 * WORLD W126 V1-MAP-WOODLAND — the family (v1) map's woods made readable: small tree symbols over each real wood (as on
 * a paper map) and a name for the biggest woods (render/world2/v1-woodland.ts). Drawn on the map base after the
 * brook and before the village labels, so the villages stay on top. RU/EN through the caller's L().
 */
import type { Game } from '@shared/index.ts';
import { V1_WOODLAND, v1Woodlands } from '../../render/world2/v1-woodland.ts';

/** For specs (window.__tfMapWoodland). */
export const mapWoodland = { woods: 0, named: [] as string[], glyphs: 0, labels: 0, draws: 0 };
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
  if (!woods.length) return;
  const cellPx = V1_WOODLAND.gridM * k;
  // a symbol every ~16 px, never denser than one per cell; its size follows the zoom (5..11 px)
  const stride = Math.max(1, Math.round(16 / Math.max(0.1, cellPx)));
  const s = Math.max(5, Math.min(11, cellPx * stride * 0.62));
  const G = V1_WOODLAND.gridM;
  ctx.save();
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
  // the names: italic, dark green on a soft light halo, at the wood's middle
  const fs = Math.max(10, Math.round(side / 44));
  ctx.font = `italic 600 ${fs}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const w of woods) {
    if (!w.name) continue;
    const x = X(w.x), y = Z(w.z);
    if (x < 0 || y < 0 || x > side || y > side) continue;
    const t = L(w.name[0], w.name[1]);
    ctx.lineWidth = Math.max(3, fs * 0.32);
    ctx.strokeStyle = 'rgba(244,240,214,0.85)';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = '#25502a';
    ctx.fillText(t, x, y);
    mapWoodland.labels++;
  }
  ctx.restore();
}
