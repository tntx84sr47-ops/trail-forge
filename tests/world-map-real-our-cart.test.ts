/** WORLD MAP-REAL-33 — our cart on the map: load icons, card text (RU/EN), drawing and tap target. */
import { describe, expect, it } from 'vitest';
import { cartWay, drawCartWay, drawOurCart, ourCargoText, ourCartAtTap, ourCartStats, ourCartText, toggleCartWay, updateCartWay, wayMetres, minimapWayPts, drawMinimapWay, WAY_ARRIVED, type CartWay, type OurCart } from '../client/src/ui/panels/map-our-cart.ts';

function fakeCtx() {
  const texts: string[] = [];
  const ctx: Record<string, unknown> = { texts, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '' };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'ellipse', 'stroke', 'fill', 'translate', 'rotate', 'rect', 'roundRect', 'setLineDash', 'clip']) ctx[m] = () => {};
  ctx.fillText = (t: string) => texts.push(t);
  return ctx as unknown as CanvasRenderingContext2D & { texts: string[] };
}
const cart = (o: Partial<OurCart> = {}): OurCart => ({ x: 100, z: -50, yaw: 0, hitchedHorseId: null, cargo: { wood: 40, stone: 12 }, ...o });

describe('MAP-REAL-33 our cart on the map', () => {
  it('load: known goods by icon (biggest first), the rest under 📦, at most three icons', () => {
    expect(ourCargoText({ wood: 40, stone: 12 })).toBe('🪵 40 🪨 12');
    expect(ourCargoText({ stone: 3, wood: 9, fish_raw: 5, herb: 2 })).toBe('🪵 9 🪨 3 📦 7');
    expect(ourCargoText({ wood: 1, stone: 2, fiber: 3, food: 4 })).toBe('🍞 4 🌾 3 📦 3');
    expect(ourCargoText({})).toBe('');
    expect(ourCargoText(undefined)).toBe('');
  });
  it('card: what it carries, how far and which way, hitched or parked (RU/EN)', () => {
    expect(ourCartText(cart(), { x: 100, z: 70 }, false)).toBe('Our cart · 🪵 40 🪨 12 · 120 m ↑ · parked');
    expect(ourCartText(cart({ hitchedHorseId: 'h1', cargo: {} }), { x: 101, z: -50 }, true)).toBe('Наша телега · пустая · запряжена');
    expect(ourCartText(cart(), { x: 0, z: -50 }, true)).toBe('Наша телега · 🪵 40 🪨 12 · 100 м → · стоит');
  });
  it('draws on the page with its load, gives a tap target; off the page or no cart: nothing', () => {
    const ctx = fakeCtx();
    expect(drawOurCart(ctx, cart(), (x) => x, (z) => z + 100, 400)).toBe(true);
    expect(ctx.texts).toEqual(['🪵 40 🪨 12']);
    expect(ourCartStats).toMatchObject({ drawn: 1, px: 100, py: 50, icons: '🪵 40 🪨 12' });
    expect(ourCartAtTap(105, 52)).toBe(true);
    expect(ourCartAtTap(140, 52)).toBe(false);
    expect(drawOurCart(fakeCtx(), cart({ x: 900 }), (x) => x, (z) => z + 100, 400)).toBe(false);
    expect(ourCartAtTap(105, 52)).toBe(false);
    expect(drawOurCart(fakeCtx(), null, (x) => x, (z) => z, 400)).toBe(false);
  });

  it('MAP-REAL-34: the card gives the walk by trail when the way is drawn (never shorter than the straight line)', () => {
    expect(ourCartText(cart(), { x: 100, z: 70 }, false, 310.4)).toBe('Our cart · 🪵 40 🪨 12 · 310 m by trail ↑ · parked');
    expect(ourCartText(cart(), { x: 0, z: -50 }, true, 140)).toBe('Наша телега · 🪵 40 🪨 12 · 140 м по тропе → · стоит');
    expect(ourCartText(cart(), { x: 0, z: -50 }, false, 60)).toBe('Our cart · 🪵 40 🪨 12 · 100 m by trail → · parked');
  });
  it('MAP-REAL-34: the way to the cart — tap on/off, re-planned only when you or the cart moved, dropped with no cart', () => {
    const way: CartWay = { on: false, pts: null, m: 0, px: 0, pz: 0, cx: 0, cz: 0 };
    let calls = 0;
    const route = (a: { x: number; z: number }, b: { x: number; z: number }) => { calls++; return [a, { x: a.x, z: b.z }, b]; };
    const c = { x: 30, z: 40 };
    expect(updateCartWay(way, { x: 0, z: 0 }, c, route)).toBe(false);
    expect(way.pts).toBeNull();
    expect(toggleCartWay(way)).toBe(true);
    expect(updateCartWay(way, { x: 0, z: 0 }, c, route)).toBe(true);
    expect(way.m).toBe(70);
    expect(wayMetres(way.pts)).toBe(70);
    expect(updateCartWay(way, { x: 0, z: 20 }, c, route)).toBe(false); // walking along the way: keep it
    expect(way.m).toBe(50); // … and count only the metres still ahead
    expect(updateCartWay(way, { x: 15, z: 0 }, c, route)).toBe(false); // 15 m off the way: keep
    expect(updateCartWay(way, { x: 25, z: 0 }, c, route)).toBe(true); // 25 m off: re-plan (MAP-REAL-36)
    expect(updateCartWay(way, { x: 25, z: 0 }, { x: 30, z: 45 }, route)).toBe(true); // the cart was moved
    expect(calls).toBe(3);
    expect(updateCartWay(way, { x: 25, z: 0 }, { x: 30, z: 45 }, () => null)).toBe(false);
    way.pts = null;
    expect(updateCartWay(way, { x: 25, z: 0 }, { x: 30, z: 45 }, () => null)).toBe(true); // no route: a straight line
    expect(way.pts).toEqual([{ x: 25, z: 0 }, { x: 30, z: 45 }]);
    expect(toggleCartWay(way)).toBe(false);
    expect(way.pts).toBeNull();
    toggleCartWay(way);
    updateCartWay(way, { x: 0, z: 0 }, null, route);
    expect(way.on).toBe(false);
    expect(drawCartWay(fakeCtx(), [{ x: 0, z: 0 }, { x: 1, z: 1 }], (x) => x, (z) => z)).toBe(2);
    expect(drawCartWay(fakeCtx(), null, (x) => x, (z) => z)).toBe(0);
    expect(cartWay.on).toBe(false); // the shared one starts off
  });

  it('MAP-REAL-35: the way stays on until you reach the cart, then turns itself off', () => {
    const way: CartWay = { on: true, pts: null, m: 0, px: 0, pz: 0, cx: 0, cz: 0 };
    const route = (a: { x: number; z: number }, b: { x: number; z: number }) => [a, b];
    expect(updateCartWay(way, { x: 0, z: 0 }, { x: 100, z: 0 }, route)).toBe(true);
    expect(updateCartWay(way, { x: 100 - WAY_ARRIVED - 1, z: 0 }, { x: 100, z: 0 }, route)).toBe(false); // still on, walked along it
    expect(way.m).toBeCloseTo(WAY_ARRIVED + 1);
    expect(way.on).toBe(true);
    expect(updateCartWay(way, { x: 100 - WAY_ARRIVED + 1, z: 0 }, { x: 100, z: 0 }, route)).toBe(false);
    expect(way.on).toBe(false);
    expect(way.pts).toBeNull();
  });
  it('MAP-REAL-35: minimap frame is heading-up (ahead = up) and the drawing counts points inside the disc', () => {
    // yaw 0 in the hud basis: a point 50 m at +z is straight up; +x is to the left on screen
    const sp = minimapWayPts([{ x: 0, z: 0 }, { x: 0, z: 50 }, { x: 50, z: 0 }, { x: 0, z: 500 }], 0, 0, 0, 100, 200);
    expect(sp[0]).toEqual({ x: 100, y: 100 });
    expect(sp[1]!.x).toBeCloseTo(100);
    expect(sp[1]!.y).toBeCloseTo(100 - 46);
    expect(sp[2]!.x).toBeCloseTo(100 - 46);
    expect(sp[2]!.y).toBeCloseTo(100);
    expect(drawMinimapWay(fakeCtx(), sp, 200)).toBe(3); // the 500 m point is off the disc
    expect(minimapWayPts(null, 0, 0, 0, 100, 200)).toEqual([]);
    expect(drawMinimapWay(fakeCtx(), [], 200)).toBe(0);
  });
});
