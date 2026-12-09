/** Local shoulder cap profiles, metres; mirror by anchor side.
 * No shoulder pivot relocation. Radius shrinks to a small hidden terminal cap. */
export function shoulderCap(build,side){
 const w=.88+Math.max(0,Math.min(1,build))*.30,s=side<0?-1:1;
 return [
 [-s*.020,-.035,0,.076*w,.073*w],
 [-s*.036,.016,0,.065*w,.064*w],
 [-s*.084,.038,-.002,.040*w,.044*w],
 [-s*.120,.054,-.003,.012*w,.014*w]
 ];
}
export function shoulderTorso(build){
 const w=.88+Math.max(0,Math.min(1,build))*.30;
 return [[.43,.236*w,.144],[.49,.272*w,.123],[.535,.263*w,.109],[.575,.188*w,.088],[.615,.092,.075],[.642,.072,.067]];
}
