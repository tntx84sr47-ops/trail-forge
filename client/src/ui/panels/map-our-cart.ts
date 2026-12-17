/**
 * WORLD MAP-REAL-33 «our cart on the map»: the family's own cart (state.cart) on the big map and the HUD minimap, so
 * «where did we leave the cart?» has an answer. Drawn like the village carts (MAP-REAL-24) but in the family's colours,
 * with a little pennant, its load icons and, when hitched, the horse in front. An adult's tap names it:
 * «Our cart · 🪵 40 🪨 12 · 120 m ↗ · parked». Pure canvas over plain data (no three.js), so root tests can import it.
 */
import { mapArrow, STOCK_ICON } from './map-buildings';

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

/** «Our cart · 🪵 40 · 120 m ↗ · parked» / «Наша телега · … · запряжена». */
export function ourCartText(cart: OurCart, from: { x: number; z: number }, ru: boolean): string {
  const load = ourCargoText(cart.cargo);
  const d = Math.hypot(cart.x - from.x, cart.z - from.z);
  const way = d >= 3 ? ` · ${Math.round(d)} ${ru ? 'м' : 'm'} ${mapArrow(cart.x - from.x, cart.z - from.z)}` : '';
  const state = cart.hitchedHorseId ? (ru ? 'запряжена' : 'hitched') : ru ? 'стоит' : 'parked';
  return `${ru ? 'Наша телега' : 'Our cart'}${load ? ` · ${load}` : ` · ${ru ? 'пустая' : 'empty'}`}${way} · ${state}`;
}

if (typeof window !== 'undefined') (window as unknown as { __tfOurCart?: unknown }).__tfOurCart = ourCartStats;
