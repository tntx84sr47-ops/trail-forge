// Deterministic lab-only motion course and bounded upper-body secondary motion.
export function heroMotionCourse(t,kind="locomotion"){
 t=Math.max(0,Number.isFinite(t)?t:0);
 const s=x=>{let u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
 if(kind==="idle")return {speed:0,heading:0,anim:"idle",grip:0};
 if(kind==="work"){let k=t%12;return {speed:0,heading:0,anim:k<2?"idle":k<6?"swing_axe":k<10?"craft":"idle",grip:k>=2&&k<10?1:0};}
 if(kind==="turn"){let k=t%16;return {speed:1.6*s(k/.85)*(1-s((k-13)/1.2)),heading:Math.PI*.65*s((k-3)/2)-Math.PI*1.3*s((k-8)/2.5)+Math.PI*.65*s((k-13)/2),anim:k<.08||k>=14.2?"idle":"walk",grip:0};}
 let k=t%16;let speed=1.6*s((k-2)/1.1)+1.8*s((k-6)/1.25)-3.4*s((k-10)/1.4);
 return {speed:Math.max(0,speed),heading:0,anim:speed<.08?"idle":speed<2.3?"walk":"run",grip:0};
}

export function heroMotionStep(state,dt,speed,heading,phase,active){
 const cl=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
 dt=cl(dt,0,.1);speed=cl(speed,0,10);heading=Number.isFinite(heading)?heading:0;phase=Number.isFinite(phase)?phase:0;
 const prev=state.ready?state.speed:speed,angle=state.ready?Math.atan2(Math.sin(heading-state.heading),Math.cos(heading-state.heading)):0;
 const a=dt>0?cl((speed-prev)/dt,-9,9):0,turn=dt>0?cl(angle/dt,-4,4):0;
 state.ready=true;state.speed=speed;state.heading=heading;
 const e=1-Math.exp(-dt*9);state.accel+=(a-state.accel)*e;state.turn+=(turn-state.turn)*e;
 const move=active?cl(speed/1.6,0,1):0,run=cl((speed-1.6)/2,0,1);
 const pitch=active?cl(state.accel*.011,-.065,.065):0;
 const roll=active?cl(-state.turn*.025,-.085,.085)+Math.sin(phase)*.014*move:0;
 const twist=active?Math.cos(phase)*(.018+.018*run)*move:0;
 const swing=active?Math.sin(phase-.32)*(.025+.035*run)*move:0;
 return {pitch,roll,twist,swing,acceleration:state.accel,turn:state.turn};
}
