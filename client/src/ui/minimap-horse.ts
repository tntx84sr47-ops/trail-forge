/**
 * WORLD W54 (S-6ac8d5e): the family's tamed horse on the minimap edge (🐴 on a small cream disc with an arrow) when it
 * is beyond the minimap range, so a child knows which way their horse is. hud.ts drawMinimap calls this (WORLD hook).
 */
import type { Game } from '@shared/index.ts';
import { minimapEdgeMark } from '@shared/world/minimap-edge.ts';
import { drawMinimapStraw } from './panels/map-straw.ts';
import { minimapDots, trail, TRAIL } from '../render/world2/tracks-store.ts';
import { drawMinimapLairs } from '../combat/map-lairs'; // ==== COMBAT ==== MAP-LAIRS-2

/** W95 MINIMAP-TRAIL (S-0606372): the family's fresh prints as a faint cream dotted trail, under every mark. */
function drawMinimapTrail(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const p = g.state.player.position;
  const pts = trail.dots.length ? minimapDots(trail.dots, p.x, p.z, g.state.player.yaw, range, w) : [];
  ctx.canvas.dataset.trail = String(pts.length);
  if (!pts.length) return;
  ctx.save();
  for (const d of pts) {
    ctx.fillStyle = `rgba(${TRAIL.rgb},${(TRAIL.alpha * d.a).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, TRAIL.dotPx, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMinimapHorse(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  drawMinimapTrail(ctx, g, w, range); // W95: under the straw / lair / horse marks
  drawMinimapStraw(ctx, g, w, range); // S-fbcf548: 🎯 straw targets inside the minimap range (under the horse / Adam marks)
  drawMinimapLairs(ctx, g, w, range); // ==== COMBAT ==== MAP-LAIRS-2 known boss lairs inside the minimap range
  const st = g.state;
  const h = st.player.mounted ? undefined : st.horses.find((x) => x.tamed && !x.mounted);
  const p = st.player.position;
  const m = h ? minimapEdgeMark(h.x, h.z, p.x, p.z, st.player.yaw, range, w / 2, w / 2, w * 0.31) : null; // inside the bronze frame and its brackets
  ctx.canvas.dataset.horseEdge = m ? `${Math.round(m.x)},${Math.round(m.y)}` : '';
  if (!m) return;
  const r = Math.max(7, w * 0.055);
  ctx.save();
  // the arrow tip pointing out past the disc
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.moveTo(m.x + Math.cos(m.ang) * (r + 5), m.y + Math.sin(m.ang) * (r + 5));
  ctx.lineTo(m.x + Math.cos(m.ang + 0.7) * r, m.y + Math.sin(m.ang + 0.7) * r);
  ctx.lineTo(m.x + Math.cos(m.ang - 0.7) * r, m.y + Math.sin(m.ang - 0.7) * r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,248,225,.95)';
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `${Math.round(r * 1.3)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐴', m.x, m.y + 1);
  ctx.restore();
}
