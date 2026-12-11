/** Local upper-shirt contour, not skeletal posture or contact authority.
 * Two mutually exclusive sagittal morphs, with fixed collar/waist/armholes. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function postureWarp(x,y,z,sign){
 const m=smooth((y-.14)/.12)*smooth((.56-y)/.13)*smooth((.235-Math.abs(x))/.10);
 const upper=smooth((y-.25)/.20),back=smooth((.025-z)/.12),s=sign<0?-1:1;
 // Slight thoracic flexion moves the upper surface forward, increases back
 // curvature and reduces chest projection. Extension reverses the response.
 return [x,y-s*.004*m*upper,z+s*m*(.010*upper+.004*back-.003*(1-back))];
}
export function makePostureState(){return {amount:0};}
export function postureStep(state,dt,anim,speed,acceleration,age,contact){
 const eligible=!contact&&['idle','walk','run','sprint'].includes(anim)&&Number.isFinite(speed);
 if(!eligible){state.amount=0;return {eligible:false,amount:0,weights:[0,0]};}
 const a=Number.isFinite(age)?clamp(age,14,42):25,v=clamp(Math.abs(speed)/3.4),acc=clamp(Number.isFinite(acceleration)?acceleration/4:0,-1,1);
 const target=clamp(.12*v+.38*v*v+.18*acc-.13*(1-v)*smooth((a-14)/11),-1,1);
 const t=clamp(Number.isFinite(dt)?dt:0,0,.1);
 state.amount+=(target-state.amount)*(1-Math.exp(-t*5));
 return {eligible:true,amount:state.amount,weights:[Math.max(0,state.amount),Math.max(0,-state.amount)]};
}
