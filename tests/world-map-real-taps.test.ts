/**
 * WORLD MAP-REAL-30 — one tap order on the big map (pieces > houses > carts > bridges) and minimap bridge decks that
 * never touch the big map's tap targets.
 */
import { describe, expect, it } from 'vitest';
import { firstMapTap, MAP_TAP_ORDER, type MapTapKind } from '../client/src/ui/panels/map-taps.ts';
import { drawBridges, mapBridgeStats, type MapBridge } from '../client/src/ui/panels/map-bridges.ts';

const all = (hit: MapTapKind[]) => {
  const asked: MapTapKind[] = [];
  const h = Object.fromEntries((['piece', 'house', 'cart', 'bridge'] as const).map((k) => [k, () => (asked.push(k), hit.includes(k))])) as Record<MapTapKind, () => boolean>;
  return { h, asked };
};

describe('MAP-REAL-30 map tap order', () => {
  it('pieces > village houses > carts > bridges', () => {
    expect(MAP_TAP_ORDER.map((r) => r.kind)).toEqual(['piece', 'house', 'cart', 'bridge']);
    expect(firstMapTap(8, all(['piece', 'house', 'cart', 'bridge']).h)?.kind).toBe('piece');
    expect(firstMapTap(8, all(['house', 'cart']).h)?.kind).toBe('house'); // a cart parked at a village never hides a house
    expect(firstMapTap(8, all(['cart', 'bridge']).h)?.kind).toBe('cart'); // a cart on a bridge keeps its own card
    expect(firstMapTap(8, all(['bridge']).h)?.kind).toBe('bridge');
    expect(firstMapTap(8, all([]).h)).toBeNull();
  });
  it('zoom rules: the whole map (×1) only takes carts; the CSS-scaled ×2 takes nothing; carts stop other listeners', () => {
    const one = all(['piece', 'house', 'cart', 'bridge']);
    expect(firstMapTap(1, one.h)?.kind).toBe('cart');
    expect(one.asked).toEqual(['cart']);
    const two = all(['piece', 'house', 'cart', 'bridge']);
    expect(firstMapTap(2, two.h)).toBeNull();
    expect(two.asked).toEqual([]);
    expect(MAP_TAP_ORDER.find((r) => r.kind === 'cart')!.stop).toBe(true);
  });
  it('the minimap draws decks with stats off: the big map keeps its own tap targets', () => {
    const ctx: Record<string, unknown> = {};
    for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'translate', 'rotate', 'fillRect']) ctx[m] = () => {};
    const B: MapBridge = { road: 'a~b', river: 'quiet', x: 0, z: 0, yaw: 0, length: 9, width: 3.8, surface: 'stone' };
    drawBridges(ctx as unknown as CanvasRenderingContext2D, [B], (x) => 100 + x, (z) => 100 + z, 6, 400);
    expect(mapBridgeStats.drawn).toBe(1);
    const mini = drawBridges(ctx as unknown as CanvasRenderingContext2D, [B, { ...B, x: 10 }], (x) => 50 + x, (z) => 50 + z, 2, 120, false);
    expect(mini.length).toBe(2);
    expect(mapBridgeStats.drawn).toBe(1);
    expect(mapBridgeStats.hits[0]!.px).toBe(100);
  });
});
