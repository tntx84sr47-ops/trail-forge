/**
 * WORLD W54 (S-6ac8d5e): the family's tamed horse on the minimap edge (🐴 on a small cream disc with an arrow) when it
 * is beyond the minimap range, so a child knows which way their horse is. hud.ts drawMinimap calls this (WORLD hook).
 */
import type { Game } from '@shared/index.ts';
import { minimapEdgeMark } from '@shared/world/minimap-edge.ts';
import { drawMinimapStraw } from './panels/map-straw.ts';
import { minimapDots, trail, TRAIL } from '../render/world2/tracks-store.ts';
import { drawMinimapLairs } from '../combat/map-lairs'; // ==== COMBAT ==== MAP-LAIRS-2
import { cartWay, drawMinimapWay, minimapWayPts, updateCartWay } from './panels/map-our-cart.ts'; // MAP-REAL-35
import { trailRoute } from '@shared/world/path.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { GOAL_INK, goalWay, updateGoalWay, wayProgress, wayAhead, wayTime, wayReadout, wayView, drawMinimapReadout, readoutHit, readoutBox, WALK_SPEED, RIDE_SPEED } from './panels/map-way.ts'; // MAP-REAL-36 (-39: readout, -40: its tap)
import { mainTarget } from './panels/q1-data';
import { getLocale } from '../i18n'; // MAP-REAL-39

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

/**
 * MAP-REAL-33: the family's own cart on the disc — a small blue cart with its red pennant where it stands, or, beyond the
 * minimap range, a 🛒 on the rim with an arrow (like the horse), so «where did we leave the cart?» is one glance.
 * Hidden when it is right next to you (it would sit under your arrow).
 */
export function drawMinimapCart(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const st = g.state;
  const c = st.cart;
  const p = st.player.position;
  const d = c ? Math.hypot(c.x - p.x, c.z - p.z) : 0;
  ctx.canvas.dataset.cart = '';
  if (!c || d < 8) return;
  const m = minimapEdgeMark(c.x, c.z, p.x, p.z, st.player.yaw, range, w / 2, w / 2, w * 0.31);
  ctx.save();
  if (m) {
    const r = Math.max(7, w * 0.055);
    ctx.fillStyle = '#2f6f8f';
    ctx.beginPath();
    ctx.moveTo(m.x + Math.cos(m.ang) * (r + 5), m.y + Math.sin(m.ang) * (r + 5));
    ctx.lineTo(m.x + Math.cos(m.ang + 0.7) * r, m.y + Math.sin(m.ang + 0.7) * r);
    ctx.lineTo(m.x + Math.cos(m.ang - 0.7) * r, m.y + Math.sin(m.ang - 0.7) * r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,225,.95)';
    ctx.strokeStyle = '#2f6f8f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `${Math.round(r * 1.2)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛒', m.x, m.y + 1);
    ctx.canvas.dataset.cart = `edge:${Math.round(m.x)},${Math.round(m.y)}`;
  } else {
    // the hud.ts heading-up basis: screen = centre + scale · (−dx·cos + dz·sin, −(dx·sin + dz·cos))
    const sc = (w * 0.46) / range, cos = Math.cos(st.player.yaw), sin = Math.sin(st.player.yaw);
    const dx = c.x - p.x, dz = c.z - p.z;
    const x = w / 2 + sc * (-dx * cos + dz * sin), y = w / 2 - sc * (dx * sin + dz * cos);
    ctx.fillStyle = 'rgba(255,248,225,.9)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6f8f';
    ctx.strokeStyle = '#d8a93a';
    ctx.lineWidth = 1;
    ctx.fillRect(x - 4, y - 2.5, 8, 5);
    ctx.strokeRect(x - 4, y - 2.5, 8, 5);
    ctx.fillStyle = '#1f150a';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * 2.5, y + 3.2, 1.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#3b2a14';
    ctx.beginPath();
    ctx.moveTo(x, y - 2.5);
    ctx.lineTo(x, y - 8);
    ctx.stroke();
    ctx.fillStyle = '#d8423a';
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 4, y - 6.8);
    ctx.lineTo(x, y - 5.6);
    ctx.closePath();
    ctx.fill();
    ctx.canvas.dataset.cart = `in:${Math.round(x)},${Math.round(y)}`;
  }
  ctx.restore();
}

/** MAP-REAL-35: the way back to our cart (switched on by a tap on it on the big map) in the round minimap, until you get there. */
export function drawMinimapCartWay(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const st = g.state;
  if (st.worldV !== 2 || st.childMode) cartWay.on = false;
  const p = st.player.position;
  updateCartWay(cartWay, p, st.cart, (a, b) => trailRoute(createHeightContext(st.seed, st.mapId, 2), a, b));
  const n = cartWay.pts ? drawMinimapWay(ctx, minimapWayPts(cartWay.pts, p.x, p.z, st.player.yaw, range, w), w) : 0;
  ctx.canvas.dataset.cartWay = cartWay.pts ? `${n},${Math.round(cartWay.m)}` : '';
}

/** MAP-REAL-36: the quest goal's trail route (the big map's gold dashes) in the round minimap, kids and adults, v2. */
export function drawMinimapGoalWay(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const st = g.state;
  const p = st.player.position;
  const goal = st.worldV === 2 ? mainTarget(st)?.target : null;
  updateGoalWay(goalWay, p, goal, (a, b) => trailRoute(createHeightContext(st.seed, st.mapId, 2), a, b));
  const n = goalWay.pts ? drawMinimapWay(ctx, minimapWayPts(goalWay.pts, p.x, p.z, st.player.yaw, range, w), w, GOAL_INK) : 0;
  ctx.canvas.dataset.goalWay = goalWay.pts ? String(n) : '';
}

/** MAP-REAL-39: how far along the way that is on — the cart way wins over the goal route; kids read metres, adults minutes. */
export function drawMinimapWayReadout(ctx: CanvasRenderingContext2D, g: Game, w: number): void {
  const st = g.state;
  const p = st.player.position;
  const kind = cartWay.pts ? 'cart' : goalWay.pts ? 'goal' : null;
  const pts = kind === 'cart' ? cartWay.pts : goalWay.pts;
  let text = '';
  if (kind && pts) {
    const left = wayProgress(pts, p).left;
    const sec = st.childMode ? 0 : wayTime(wayAhead(pts, p), st.player.mounted ? RIDE_SPEED : WALK_SPEED, (x, z) => g.heightAt(x, z));
    text = wayReadout(kind, left, sec, !!st.childMode, wayView.toddler(), getLocale() === 'ru');
  }
  drawMinimapReadout(ctx, text, w);
  ctx.canvas.dataset.wayReadout = text;
  readoutCanvas = ctx.canvas; // MAP-REAL-40
  ctx.canvas.dataset.readoutBox = text ? [readoutBox.x0, readoutBox.y0, readoutBox.x1, readoutBox.y1].map(Math.round).join(',') : '';
  readoutKind = text ? kind : null;
}

/* MAP-REAL-40: a tap on the «🛒» pill stops the cart way (the minimap's map opener asks first, like the 🔧 chip). */
let readoutCanvas: HTMLCanvasElement | null = null;
let readoutKind: 'cart' | 'goal' | null = null;
export const readoutTaps = { stops: 0 };
/** Returns true when the tap hit the «🛒» pill and the cart way was stopped (the opener then does not open the map). */
export function stopWayTapAt(clientX: number, clientY: number): boolean {
  const cv = readoutCanvas;
  if (!cv || !cv.isConnected || readoutKind !== 'cart') return false;
  const r = cv.getBoundingClientRect();
  const sx = cv.width / Math.max(1, r.width);
  if (!readoutHit((clientX - r.left) * sx, (clientY - r.top) * sx, 8 * sx)) return false;
  cartWay.on = false;
  cartWay.pts = null;
  cartWay.m = 0;
  readoutKind = null;
  readoutTaps.stops++;
  cv.dataset.wayStops = String(readoutTaps.stops);
  return true;
}

export function drawMinimapHorse(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  drawMinimapTrail(ctx, g, w, range); // W95: under the straw / lair / horse marks
  drawMinimapStraw(ctx, g, w, range); // S-fbcf548: 🎯 straw targets inside the minimap range (under the horse / Adam marks)
  drawMinimapLairs(ctx, g, w, range); // ==== COMBAT ==== MAP-LAIRS-2 known boss lairs inside the minimap range
  drawMinimapGoalWay(ctx, g, w, range); // MAP-REAL-36: the quest goal's route (under the cart way)
  drawMinimapCartWay(ctx, g, w, range); // MAP-REAL-35: the way back to our cart (under its mark)
  drawMinimapCart(ctx, g, w, range); // MAP-REAL-33: our cart (under the horse mark)
  drawMinimapWayReadout(ctx, g, w); // MAP-REAL-39: «🛒 ≈ 2 min» / «📜 350 m» at the bottom of the disc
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
