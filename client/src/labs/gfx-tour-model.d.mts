export interface GfxTourSpot {name:string;px:number;pz:number;heading:number}
export const GFX_TOUR_MS:12000;
export const GFX_TOUR_HALF_METRES:12;
export function gfxTourOffset(elapsedMs:number,durationMs?:number):number;
export function gfxTourSpot<T extends GfxTourSpot>(spot:T,offset:number):T;
export function gfxTourCell(x:number,z:number):[number,number];
