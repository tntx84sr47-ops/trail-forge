/** Shared local waist geometry contract for tucked clothing. */
export const WAIST={shirtBottom:.098,trouserTop:.112,beltBottom:.080,beltTop:.121};
export function waistRadii(build){const w=.88+Math.max(0,Math.min(1,build))*.30;return {x:.173*w,z:.126};}
export function tuckedFoldMask(y){const t=Math.max(0,Math.min(1,(y-.125)/.10));return t*t*(3-2*t);}
export function waistRings(build){const r=waistRadii(build);return {
 shirt:[[WAIST.shirtBottom,r.x-.008,r.z-.008],[.14,r.x-.005,r.z-.006]],
 trousers:[[.072,r.x-.004,r.z-.003],[WAIST.trouserTop,r.x-.007,r.z-.007]],
 belt:[[WAIST.beltBottom,r.x+.007,r.z+.007],[.088,r.x+.009,r.z+.009],[.112,r.x+.009,r.z+.009],[WAIST.beltTop,r.x+.006,r.z+.006]]
};}
