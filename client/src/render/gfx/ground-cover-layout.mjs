/** Deterministic centre-first ground cover for the opt-in gfx renderer (no WebGL dependency). */
export const GROUND_COVER_MAX_INSTANCES = 12000;
const CONFIG = Object.freeze({
  medium: Object.freeze({cap:4800, perCell:Object.freeze([8,5,3])}),
  high: Object.freeze({cap:8000, perCell:Object.freeze([10,5,2])}),
  ultra: Object.freeze({cap:12000, perCell:Object.freeze([12,4,1])}),
});
/** Hardware allocation is sized for the largest per-tier cap. */
export function groundCoverCap(tier) { return CONFIG[tier]?.cap ?? 0; }
/** Dense close to camera; sparse in the distance to avoid cutting off whole compass directions. */
export function groundCoverSamples(tier,distance,radius) {
  const t=CONFIG[tier];
  if(!t||!Number.isFinite(distance)||!Number.isFinite(radius)||radius<=0||distance<0||distance>radius) return 0;
  const ratio=distance/radius;
  return t.perCell[ratio<=.33?0:ratio<=.66?1:2];
}
/** Every 2m cell once, by growing square rings, stable under the 12m camera snap. */
export function* groundCoverCells(span) {
  if(!Number.isInteger(span)||span<0||span>512)return;
  yield [0,0];
  for(let r=1;r<=span;r++){
    for(let x=-r;x<=r;x++){yield [x,-r];yield [x,r];}
    for(let z=-r+1;z<=r-1;z++){yield [-r,z];yield [r,z];}
  }
}


/**
 * The guest's terrain delta arrives over the room replica and is applied to
 * game.heightAt separately. Its revision is part of the cover cache key, so
 * replanted ground never leaves static clumps floating at the old elevation.
 * Keep this pure and backwards-compatible with worlds without earthworks.
 */
export function groundCoverCacheKey(seed,mapId,worldV,tier,cx,cz,terrainRev,builds=[]) {
  const rev=Number.isSafeInteger(terrainRev)&&terrainRev>=0?terrainRev:0;
  return [seed,mapId,worldV,tier,cx,cz,rev,...builds.map(b=>b.uid+':'+b.x+':'+b.z)].join('|');
}
