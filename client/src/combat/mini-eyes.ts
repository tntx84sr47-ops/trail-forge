/**
 * NIGHT-EYES (COMBAT, claude5) — on the minimap at night, every creature whose eyes shine at you right now shows as a
 * pair of small glowing dots in its species colour on a dark spot: «something is watching you from the dark». The
 * pair lies across the line to the hero (the eyes look at you). Reads eyeshineLayer.watchers(); nothing by day.
 */
import type { GameState } from '@shared/types';
import { eyeshineLayer, eyeshineStats } from './eyeshine';

const hex = (c: number, a: number): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a.toFixed(2)})`;

export function drawMiniEyes(ctx: CanvasRenderingContext2D, st: GameState, w: number, range: number): void {
  const list = eyeshineLayer.watchers();
  let n = 0;
  if (list.length) {
    const p = st.player.position;
    const yaw = st.player.yaw;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const scale = (w * 0.46) / range;
    const dot = Math.max(2, w * 0.02);
    const spot = Math.max(6.5, w * 0.06);
    ctx.save();
    for (const e of list) {
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      if (Math.hypot(dx, dz) > range * 0.92) continue;
      let x = w / 2 + (-dx * c + dz * sn) * scale;
      let y = w / 2 - (dx * sn + dz * c) * scale;
      // close watchers would hide under the hero's arrow: keep them just outside it, on their own side
      const off = Math.hypot(x - w / 2, y - w / 2);
      const minR = spot * 2.2;
      if (off < minR) {
        const k = off > 0.01 ? minR / off : 0;
        x = w / 2 + (x - w / 2) * k;
        y = w / 2 + (y - w / 2) * k - (k ? 0 : minR);
      }
      // across the line to the hero (the map centre)
      const lx = w / 2 - x;
      const ly = w / 2 - y;
      const l = Math.hypot(lx, ly) || 1;
      const ax = (-ly / l) * dot * 1.3;
      const ay = (lx / l) * dot * 1.3;
      const a = Math.min(1, 0.35 + e.a);
      ctx.fillStyle = `rgba(8,10,18,${(0.55 * a).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, spot, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = hex(e.c, a);
      ctx.shadowBlur = dot * 2.5;
      ctx.fillStyle = hex(e.c, a);
      for (const sd of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + ax * sd, y + ay * sd, dot, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      n++;
    }
    ctx.restore();
  }
  eyeshineStats.mini = n;
}
