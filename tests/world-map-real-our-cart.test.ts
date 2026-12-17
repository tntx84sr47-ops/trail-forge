/** WORLD MAP-REAL-33 — our cart on the map: load icons, card text (RU/EN), drawing and tap target. */
import { describe, expect, it } from 'vitest';
import { drawOurCart, ourCargoText, ourCartAtTap, ourCartStats, ourCartText, type OurCart } from '../client/src/ui/panels/map-our-cart.ts';

function fakeCtx() {
  const texts: string[] = [];
  const ctx: Record<string, unknown> = { texts, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '' };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'ellipse', 'stroke', 'fill', 'translate', 'rotate', 'rect', 'roundRect']) ctx[m] = () => {};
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
});
