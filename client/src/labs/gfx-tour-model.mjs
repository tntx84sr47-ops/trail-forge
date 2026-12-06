/** Fixed 24 m (two 12 m snapped cells) camera tour for comparable GFX A/B captures. */
export const GFX_TOUR_MS = 12000;
export const GFX_TOUR_HALF_METRES = 12;
export function gfxTourOffset(elapsedMs, durationMs=GFX_TOUR_MS) {
 if(!Number.isFinite(elapsedMs)||!Number.isFinite(durationMs)||durationMs<=0)return -GFX_TOUR_HALF_METRES;
 const t=Math.max(0,Math.min(1,elapsedMs/durationMs));
 return (t*2-1)*GFX_TOUR_HALF_METRES;
}
export function gfxTourSpot(spot,offset) {
 if(!spot||!Number.isFinite(spot.px)||!Number.isFinite(spot.pz)||!Number.isFinite(spot.heading)||!Number.isFinite(offset))return spot;
 return {...spot,px:spot.px+Math.sin(spot.heading)*offset,pz:spot.pz+Math.cos(spot.heading)*offset};
}
/** Same 12m coordinate snap used by GroundCover.update. */
export function gfxTourCell(x,z) {
 return [Math.floor(x/12),Math.floor(z/12)];
}
