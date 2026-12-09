/** Repeatable inspection angles; no effect on animation heading. */
export const reviewAngles={front:0,quarter:Math.PI/4,side:Math.PI/2,back:Math.PI};
export function reviewDistance(height,width,aspect,fov=35){
 const a=Math.max(.18,Number.isFinite(aspect)?aspect:1),t=Math.tan(fov*Math.PI/360);
 const h=Math.max(.4,height),w=Math.max(.35,width);
 return Math.max(h/(2*t*.85),w/(2*t*a*.85));
}
