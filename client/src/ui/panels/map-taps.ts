/**
 * WORLD MAP-REAL-30: one order for an adult's taps on the big map. Each kind of target that shows a card on a tap is
 * listed once, in priority order; the first that claims the tap wins. Families' own pieces first (the reason the map has a
 * close-up), then village houses, then carts (a cart parked at a village must not hide a house), then bridges (a cart on a
 * bridge keeps its own card). A new tap target is added here, at its place, not as another if-line.
 */
export type MapTapKind = 'piece' | 'house' | 'cart' | 'bridge';
export interface MapTapRule { kind: MapTapKind; /** zoom steps it answers on */ zoom: (z: number) => boolean; /** also stop other listeners */ stop?: boolean }

export const MAP_TAP_ORDER: readonly MapTapRule[] = [
  { kind: 'piece', zoom: (z) => z >= 4 },
  { kind: 'house', zoom: (z) => z >= 4 },
  { kind: 'cart', zoom: (z) => z !== 2, stop: true }, // not on the CSS-scaled ×2 step
  { kind: 'bridge', zoom: (z) => z >= 4 },
];

/** Runs the handlers in MAP_TAP_ORDER; returns the rule that took the tap, or null. */
export function firstMapTap(zoom: number, hit: Readonly<Record<MapTapKind, () => boolean>>): MapTapRule | null {
  for (const r of MAP_TAP_ORDER) if (r.zoom(zoom) && hit[r.kind]()) return r;
  return null;
}
