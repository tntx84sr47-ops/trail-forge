/**
 * WORLD MAP-REAL-33 «our cart on the map»: the family's own cart (state.cart) on the big map and the HUD minimap, so
 * «where did we leave the cart?» has an answer. Drawn like the village carts (MAP-REAL-24) but in the family's colours,
 * with a little pennant, its load icons and, when hitched, the horse in front. An adult's tap names it:
 * «Our cart · 🪵 40 🪨 12 · 120 m ↗ · parked». Pure canvas over plain data (no three.js), so root tests can import it.
 */
import { mapArrow, STOCK_ICON } from './map-buildings';
import { OFF_WAY, wayProgress } from './map-way'; // MAP-REAL-36

export interface OurCart { x: number; z: number; yaw: number; hitchedHorseId: string | null; cargo?: Partial<Record<string, number>> }
export const ourCartStats = { drawn: 0, px: 0, py: 0, r: 0, icons: '' };

/** «🪵 40 🪨 12 📦 6»: known goods by icon, biggest first, anything else summed under 📦; at most 3 icons. */
export function ourCargoText(cargo: OurCart['cargo']): string {
  const known: [string, number][] = [];
  let other = 0;
  for (const [k, n] of Object.entries(cargo ?? {})) {
    if (!n || n <= 0) continue;
    if (STOCK_ICON[k] && k !== 'goods') known.push([k, n]);
    else other += n;
  }
  known.sort((a, b) => b[1] - a[1]);
  const keep = other || known.length > 3 ? 2 : 3; // three icons at most: two goods + 📦 for the rest when it does not fit
  const parts = known.slice(0, keep).map(([k, n]) => `${STOCK_ICON[k]} ${Math.round(n)}`);
  const rest = other + known.slice(keep).reduce((s, [, n]) => s + n, 0);
  if (rest) parts.push(`📦 ${Math.round(rest)}`);
  return parts.join(' ');
}

/** Draws the cart at its spot; `scale` 1 on the whole map, more up close. Returns whether it was on the page. */
export function drawOurCart(ctx: CanvasRenderingContext2D, cart: OurCart | null | undefined, X: (x: number) => number, Z: (z: number) => number, side: number, scale = 1, icons = true): boolean {
  ourCartStats.drawn = 0;
  if (!cart) return false;
  const x = X(cart.x), y = Z(cart.z);
  if (x < -20 || y < -20 || x > side + 20 || y > side + 20) return false;
  const L = 5.5 * scale, W = 3.2 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(Math.cos(cart.yaw), Math.sin(cart.yaw))); // page x along the cart's heading (x right, z down)
  ctx.fillStyle = 'rgba(255,248,225,.9)'; // a pale halo so it stands off the relief
  ctx.beginPath();
  ctx.ellipse(cart.hitchedHorseId ? 2.5 * scale : 0, 0, L + (cart.hitchedHorseId ? 7 : 3) * scale, W + 2.6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6f8f'; // the family's blue body, gold rim
  ctx.strokeStyle = '#d8a93a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-L, -W, 2 * L, 2 * W, 1.5);
  else ctx.rect(-L, -W, 2 * L, 2 * W);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f150a'; // wheels
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(-L * 0.2, s * (W + 0.9 * scale), 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  if (cart.hitchedHorseId) { // the horse ahead of the cart
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.ellipse(L + 4.5 * scale, 0, 3.4 * scale, 1.7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#3b2a14'; // the pennant on a little mast, always upright on the page
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - W);
  ctx.lineTo(x, y - W - 7 * scale);
  ctx.stroke();
  ctx.fillStyle = '#d8423a';
  ctx.beginPath();
  ctx.moveTo(x, y - W - 7 * scale);
  ctx.lineTo(x + 5 * scale, y - W - 5.5 * scale);
  ctx.lineTo(x, y - W - 4 * scale);
  ctx.closePath();
  ctx.fill();
  const txt = icons ? ourCargoText(cart.cargo) : '';
  if (txt) {
    ctx.font = `${Math.round(10 * Math.max(1, scale * 0.8))}px system-ui`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x + 6 * scale, y - W - 6 * scale);
  }
  Object.assign(ourCartStats, { drawn: 1, px: x, py: y, r: Math.max(12, 8 * scale), icons: txt });
  return true;
}

/** Was the tap on our cart (as last drawn)? */
export function ourCartAtTap(px: number, py: number): boolean {
  return ourCartStats.drawn > 0 && Math.hypot(ourCartStats.px - px, ourCartStats.py - py) <= ourCartStats.r;
}

/** «Our cart · 🪵 40 · 120 m ↗ · parked» / «Наша телега · … · запряжена».
 *  MAP-REAL-34: with `byTrail` (metres of the drawn way) the distance is the walk: «310 m by trail ↗».
 *  MAP-REAL-38: `travel` («≈ 3 min 🚶 / ≈ 1 min 🐴») follows the distance. */
export function ourCartText(cart: OurCart, from: { x: number; z: number }, ru: boolean, byTrail?: number, travel?: string): string {
  const load = ourCargoText(cart.cargo);
  const d = Math.hypot(cart.x - from.x, cart.z - from.z);
  const m = byTrail !== undefined && byTrail >= d ? byTrail : d;
  const trail = byTrail !== undefined ? (ru ? ' по тропе' : ' by trail') : '';
  const way = d >= 3 ? ` · ${Math.round(m)} ${ru ? 'м' : 'm'}${trail} ${mapArrow(cart.x - from.x, cart.z - from.z)}${travel ? ` · ${travel}` : ''}` : ''; // MAP-REAL-38: + travel time
  const state = cart.hitchedHorseId ? (ru ? 'запряжена' : 'hitched') : ru ? 'стоит' : 'parked';
  return `${ru ? 'Наша телега' : 'Our cart'}${load ? ` · ${load}` : ` · ${ru ? 'пустая' : 'empty'}`}${way} · ${state}`;
}

/* ==== MAP-REAL-34 «the way back to our cart» ====
 * An adult's tap on our cart on the v2 map turns its way on: a dashed blue line from you to the cart along trails and
 * over bridges (the W4c trailRoute, passed in as `route` so this file stays free of the world code). The way is
 * re-planned when the cart moved 3 m or (MAP-REAL-36) you left the way by 20 m; a second tap turns it off. MAP-REAL-35: it stays on after the
 * map closes and the HUD minimap draws it too, until you reach the cart (WAY_ARRIVED). */
type P = { x: number; z: number };
export interface CartWay { on: boolean; pts: P[] | null; m: number; px: number; pz: number; cx: number; cz: number }
export const cartWay: CartWay = { on: false, pts: null, m: 0, px: 0, pz: 0, cx: 0, cz: 0 };

/** Length of a polyline in metres. */
export function wayMetres(pts: readonly P[] | null | undefined): number {
  let m = 0;
  if (pts) for (let i = 1; i < pts.length; i++) m += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  return m;
}

/** Keep the way to the cart current: plans it when on and stale, drops it when off or there is no cart.
 *  Returns true when it was (re)planned this call. */
export function updateCartWay(way: CartWay, me: P, cart: P | null | undefined, route: (a: P, b: P) => P[] | null): boolean {
  if (!way.on || !cart) {
    way.pts = null;
    way.m = 0;
    if (!cart) way.on = false;
    return false;
  }
  if (Math.hypot(cart.x - me.x, cart.z - me.z) <= WAY_ARRIVED) { // MAP-REAL-35: at the cart, the way has done its job
    way.on = false;
    way.pts = null;
    way.m = 0;
    return false;
  }
  const stale = !way.pts || Math.hypot(cart.x - way.cx, cart.z - way.cz) > 3 || wayProgress(way.pts, me).off > OFF_WAY; // MAP-REAL-36: re-plan only off the way
  if (!stale) {
    way.m = wayProgress(way.pts!, me).left; // the metres still ahead along the drawn way
    return false;
  }
  const pts = route({ x: me.x, z: me.z }, { x: cart.x, z: cart.z }) ?? [{ x: me.x, z: me.z }, { x: cart.x, z: cart.z }];
  way.pts = pts;
  way.m = wayMetres(pts);
  way.px = me.x;
  way.pz = me.z;
  way.cx = cart.x;
  way.cz = cart.z;
  return true;
}

/** MAP-REAL-35: within this many metres of the cart the way turns itself off. */
export const WAY_ARRIVED = 6;

export { minimapWayPts, drawMinimapWay } from './map-way'; // MAP-REAL-36: moved to map-way.ts (shared with the goal route)

/** The tap on our cart: first tap shows the way, the next one hides it. */
export function toggleCartWay(way: CartWay): boolean {
  way.on = !way.on;
  if (!way.on) {
    way.pts = null;
    way.m = 0;
  }
  return way.on;
}

/** Draw the way: a pale wide dash under a blue one (the family's colour), like the goal route but blue. */
export function drawCartWay(ctx: CanvasRenderingContext2D, pts: readonly P[] | null, X: (x: number) => number, Z: (z: number) => number): number {
  if (!pts || pts.length < 2) return 0;
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(X(q.x), Z(q.z)) : ctx.moveTo(X(q.x), Z(q.z))));
  ctx.strokeStyle = 'rgba(235,244,255,0.9)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#2f6fd0';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  return pts.length;
}

if (typeof window !== 'undefined') (window as unknown as { __tfOurCart?: unknown }).__tfOurCart = ourCartStats;
if (typeof window !== 'undefined') (window as unknown as { __tfCartWay?: unknown }).__tfCartWay = cartWay;
