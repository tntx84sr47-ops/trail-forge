/** Local shoulder cap profiles, metres; mirror by anchor side.
 * No shoulder pivot relocation. Radius shrinks to a small hidden terminal cap. */
export function shoulderCap(build,side){
 const w=.88+Math.max(0,Math.min(1,build))*.30,s=side<0?-1:1;
 return [
 [-s*.005,-.035,0,.082*w,.077*w],
 [-s*.022,.025,0,.073*w,.068*w],
 [-s*.045,.068,-.002,.050*w,.048*w],
 [-s*.060,.086,-.003,.012*w,.014*w]
 ];
}
export function shoulderTorso(build){
 const w=.88+Math.max(0,Math.min(1,build))*.30;
 return [[.43,.222*w,.144],[.49,.254*w,.123],[.535,.249*w,.107],[.575,.181*w,.088],[.615,.092,.075],[.642,.072,.067]];
}
