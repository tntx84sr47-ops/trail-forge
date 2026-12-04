/** Taper a 0.12 x 0.55m blade, with a narrow tip and an arched profile.
 * No extra triangles, instances, texture fetches or shader variants. */
export function bladePosition(x:number,y:number,z:number):[number,number,number]{
 const t=Math.min(1,Math.max(0,y/.55));
 return [x*(.68-.63*t)+.075*t*t,y*.73,z+.095*t*t];
}
