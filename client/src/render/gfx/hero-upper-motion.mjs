import {clavicleWarp,shoulderLift} from './hero-clavicle-study.mjs';
import {postureWarp,makePostureState,postureStep} from './hero-posture-study.mjs';
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
/** ART contour warps are torso-local. Continuous shirt uses .92m rest torso
 * offset. Protect weighted sleeves, collar and waist. No skeletal/contact solver. */
export function upperMotionDelta(x,y,z,core,kind){
 if(![x,y,z,core].every(Number.isFinite)||core<0||core>1)return [0,0,0];
 const h=y-.92,mask=smooth((core-.90)/.09)*smooth((.24-Math.abs(x))/.07)*smooth((h-.14)/.07)*smooth((.55-h)/.07);
 if(!mask)return [0,0,0];
 const p=kind===0||kind===1?clavicleWarp(x,h,z,kind===0?1:-1):postureWarp(x,h,z,kind===2?1:-1);
 return [(p[0]-x)*mask,(p[1]-h)*mask,(p[2]-z)*mask];
}
export function makeUpperMotionState(){return {posture:makePostureState(),weights:[0,0,0,0]};}
export function upperMotionStep(state,dt,anim,speed,accel,contact,right,left){
 if(!Number.isFinite(dt)||dt>.15||dt<=0){state.posture=makePostureState();state.weights=[0,0,0,0];return state.weights;}
 const p=postureStep(state.posture,dt,anim,speed,accel,25,contact);
 state.weights=p.eligible?[shoulderLift(right,1),shoulderLift(left,-1),...p.weights]:[0,0,0,0];
 return state.weights;
}
