/**
 * WORLD S-fbcf548, pure: where a 🎯 disc of radius `r` for a straw target goes on the map. Starts at the target; if it
 * would cover any `avoid` box (village icon / name, camp...) it steps outward, away from its village centre, up to 6 r;
 * if that way is blocked it tries directions turned further from it.
 * Null when no clear spot inside the map is found.
 */
export type Box = { x0: number; y0: number; x1: number; y1: number };
export type Pt = { x: number; y: number };

export function strawMapSpot(at: Pt, centre: Pt | null, r: number, side: number, avoid: readonly Box[]): Pt | null {
  let ux = centre ? at.x - centre.x : 0;
  let uy = centre ? at.y - centre.y : -1;
  const len = Math.hypot(ux, uy);
  if (len < 1e-6) { ux = 0; uy = -1; } else { ux /= len; uy /= len; }
  const a0 = Math.atan2(uy, ux);
  const clear = (x: number, y: number): boolean => {
    if (x < r || y < r || x > side - r || y > side - r) return false;
    return !avoid.some((o) => o.x0 < x + r && o.x1 > x - r && o.y0 < y + r && o.y1 > y - r);
  };
  if (clear(at.x, at.y)) return { x: at.x, y: at.y };
  // outward first, then turning away from it both ways (a name under a village icon blocks straight down)
  for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI]) {
    const dx = Math.cos(a0 + da);
    const dy = Math.sin(a0 + da);
    for (let k = 1; k <= 12; k++) {
      const x = at.x + dx * k * r * 0.5;
      const y = at.y + dy * k * r * 0.5;
      if (clear(x, y)) return { x, y };
    }
  }
  return null;
}
