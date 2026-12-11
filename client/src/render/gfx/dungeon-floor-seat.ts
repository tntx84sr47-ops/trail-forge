/** Visual-only seat for the existing 2x2x.25m dungeon floor slab.
 * Keep legacy placement on wet/steep/invalid terrain. Never change X/Z or collision.
 * A bounded 5x5 sample at construction; not a physical floor or continuous terrain guarantee. */
export function dungeonFloorSeat(x: number, z: number, legacyY: number,
  heightAt: (x: number, z: number) => number, waterLevel: number): number {
  if (![x,z,legacyY,waterLevel].every(Number.isFinite)) return legacyY;
  let lo = Infinity, hi = -Infinity;
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) {
    const h = heightAt(x + ix * .5,z + iz * .5);
    if (!Number.isFinite(h) || h < waterLevel + .10) return legacyY;
    lo = Math.min(lo,h); hi = Math.max(hi,h);
  }
  // Only lift a partly buried slab on gentle terrain, leaving at least 5cm
  // of sampled burial on the downhill edge; retain authored raised details.
  if (hi - lo > .18 || hi <= legacyY + .25 + .005) return legacyY;
  const y = hi + .02 - .25;
  if (y <= legacyY || y - legacyY > .18 || y > lo - .05) return legacyY;
  return y;
}
