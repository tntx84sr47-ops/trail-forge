/**
 * WORLD S-fbcf548: the village straw targets (COMBAT S-fbd6b06, 🎯 practice for sling / bow) as a small 🎯 disc on the
 * world map (v1 child map and v2) and on the minimap, so children can find them. Read-only: strawSpots never stores.
 * On the map a disc that would sit on a village icon / name is pushed outward (away from the village centre) until clear.
 */
import type { Game } from '@shared/index.ts';
import { strawSpots } from '@shared/combat/straw-target.ts';
import { strawMapSpot, type Box } from '@shared/world/straw-map.ts';

type St = Game['state'];
type Spot = ReturnType<typeof strawSpots>[number];

/** The spots, cached per state until the stored list or the village count changes (the unstored path samples heightAt). */
const cache = new WeakMap<object, { key: string; list: Spot[] }>();
function spots(g: Game): Spot[] {
  const st = g.state;
  const key = `${st.villages?.length ?? 0}|${st.combat?.straw?.length ?? -1}`;
  const c = cache.get(st);
  if (c && c.key === key) return c.list;
  const list = strawSpots(st, (x, z) => g.heightAt(x, z));
  cache.set(st, { key, list });
  return list;
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = 'rgba(255,246,222,.95)';
  ctx.strokeStyle = '#b5452f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `${Math.round(r * 1.3)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎯', x, y + 1);
}

/** World map: one 🎯 per straw target; returns the boxes drawn (later marks keep off them). */
export function drawMapStraw(
  ctx: CanvasRenderingContext2D,
  g: Game,
  X: (x: number) => number,
  Z: (z: number) => number,
  side: number,
  avoid: readonly Box[],
): Box[] {
  const st: St = g.state;
  const r = Math.max(7, side / 60);
  const out: Box[] = [];
  ctx.save();
  for (const t of spots(g)) {
    const v = st.villages.find((q) => q.id === t.v);
    const c = v ? { x: X(v.center.x), y: Z(v.center.z) } : null;
    const s = strawMapSpot({ x: X(t.x), y: Z(t.z) }, c, r, side, [...avoid, ...out]);
    if (!s) continue;
    disc(ctx, s.x, s.y, r);
    out.push({ x0: s.x - r, y0: s.y - r, x1: s.x + r, y1: s.y + r });
  }
  ctx.restore();
  ctx.canvas.dataset.strawAll = String(spots(g).length); // QA: targets in the world (shown = dataset.straw)
  ctx.canvas.dataset.straw = out.map((b) => `${Math.round((b.x0 + b.x1) / 2)},${Math.round((b.y0 + b.y1) / 2)}`).join(';');
  return out;
}

/** Minimap (heading-up, `range` m to the rim): a 🎯 for each target inside the range. */
export function drawMinimapStraw(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const st = g.state;
  const p = st.player.position;
  const yaw = st.player.yaw;
  const scale = (w * 0.46) / range;
  const r = Math.max(6, w * 0.045);
  let n = 0;
  ctx.save();
  for (const t of spots(g)) {
    const dx = t.x - p.x;
    const dz = t.z - p.z;
    if (Math.hypot(dx, dz) > range * 0.92) continue;
    const rx = -dx * Math.cos(yaw) + dz * Math.sin(yaw); // same basis as hud.ts drawMinimap
    const rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    disc(ctx, w / 2 + rx * scale, w / 2 - rz * scale, r);
    n++;
  }
  ctx.restore();
  ctx.canvas.dataset.straw = String(n);
}
