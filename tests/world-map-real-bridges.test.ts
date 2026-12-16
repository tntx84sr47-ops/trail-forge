/**
 * WORLD MAP-REAL-29 — bridges on the map close-up: every deck roads.ts lays is drawn at its true size, stone trails in
 * stone, the story crossing left to the story; a tap names the bridge.
 */
import { describe, expect, it } from 'vitest';
import { bridgeAtTap, bridgeCardText, drawBridges, mapBridgeStats, type MapBridge } from '../client/src/ui/panels/map-bridges.ts';
import { createHeightContext } from '../shared/terrain.ts';
import type { World2Model } from '../shared/world/index.ts';

function fakeCtx() {
  const rects: { w: number; h: number; fill: string }[] = [];
  const ctx: Record<string, unknown> = { fillStyle: '', strokeStyle: '', lineWidth: 1, rects };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'translate', 'rotate']) ctx[m] = () => {};
  ctx.fillRect = (_x: number, _y: number, w: number, h: number) => rects.push({ w, h, fill: String(ctx.fillStyle) });
  return ctx as unknown as CanvasRenderingContext2D & { rects: typeof rects };
}
const B = (o: Partial<MapBridge>): MapBridge => ({ road: 'a~b', river: 'quiet', x: 0, z: 0, yaw: 0, length: 9, width: 3.8, surface: 'packed_earth', ...o });

describe('MAP-REAL-29 bridges on the map close-up', () => {
  it('draws each deck at its true size (k px per metre), skips the story crossing and off-page decks', () => {
    const ctx = fakeCtx();
    const k = 6;
    const hits = drawBridges(ctx, [B({}), B({ surface: 'stone', x: 20 }), B({ surface: 'bridge_or_ferry', x: 40 }), B({ x: 5000 })], (x) => 100 + x * k, (z) => 100 + z * k, k, 400);
    expect(hits.map((h) => h.i)).toEqual([0, 1]);
    expect(mapBridgeStats.drawn).toBe(2);
    const decks = ctx.rects.filter((r) => r.fill === '#b58a5a' || r.fill === '#a59f94');
    expect(decks.map((r) => r.fill)).toEqual(['#b58a5a', '#a59f94']);
    expect(decks[0]!.w).toBeCloseTo(9 * k, 6);
    expect(decks[0]!.h).toBeCloseTo(3.8 * k, 6);
  });
  it('a tap finds the nearest bridge within its half-length; the card names kind, length and river (RU/EN)', () => {
    const hits = drawBridges(fakeCtx(), [B({}), B({ x: 3, surface: 'stone', river: 'lake_outflow', length: 12.4 })], (x) => 100 + x * 6, (z) => 100 + z * 6, 6, 400);
    expect(bridgeAtTap(hits, 101, 100)?.i).toBe(0);
    expect(bridgeAtTap(hits, 117, 100)?.i).toBe(1);
    expect(bridgeAtTap(hits, 100, 200)).toBeNull();
    expect(bridgeCardText(B({}), false)).toBe('Plank bridge · 9 m · Quiet stream');
    expect(bridgeCardText(B({ surface: 'stone', river: 'lake_outflow', length: 12.4 }), true)).toBe('Каменный мост · 12 м · Сток озера');
    expect(bridgeCardText(B({ surface: 'bridge', river: 'nowhere' }), false)).toBe('Bridge · 9 m');
  });
  it('the real v2 world has decks to draw, every one over a known river', () => {
    const w = createHeightContext(42, 'moontrail', 2).world2 as World2Model;
    expect(w.bridges.length).toBeGreaterThan(3);
    for (const b of w.bridges) expect(['quiet', 'lake_outflow', 'ridge_run']).toContain(b.river);
    console.log('[MAP-REAL-29] bridges', w.bridges.length, [...new Set(w.bridges.map((b) => b.surface))].join(','));
  });
});
