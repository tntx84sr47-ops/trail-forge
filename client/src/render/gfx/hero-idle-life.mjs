/** Lab-only low-amplitude idle posture. No root/leg/IK authority.
 * All angles are local radians; contacts and actions are hard exclusions. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function makeIdleState(){return {time:0,dwell:0,gate:0};}
export function idleStep(state,dt,anim,speed,contact,breath=0){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const eligible=anim==='idle'&&Number.isFinite(speed)&&Math.abs(speed)<.06&&!contact;
 if(!eligible){state.dwell=0;state.gate=0;return {eligible:false,rows:[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],shift:0,gate:0};}
 state.time+=dt;state.dwell+=dt;
 state.gate+=(smooth((state.dwell-.35)/1.25)-state.gate)*(1-Math.exp(-dt*5));
 const t=state.time,g=state.gate,b=clamp(Number.isFinite(breath)?breath:0);
 // Incommensurate slow cycles prevent an obvious metronomic sway.
 const shift=(.68*Math.sin(t*.43)+.32*Math.sin(t*.197+.6))*g;
 const twist=Math.sin(t*.31+.4)*g,look=Math.sin(t*.57+.7)*g;
 const lift=b*g;
 return {eligible:true,shift,gate:g,rows:[
  [.006*Math.sin(t*.53)*g+.004*lift,.011*twist,.016*shift],
  [-.004*Math.sin(t*.53)*g,.015*look-.007*twist,-.010*shift],
  [.009*shift-.003*lift,.004*twist,.006*shift-.004*lift],
  [-.009*shift-.003*lift,-.004*twist,.006*shift+.004*lift]
 ]};
}
