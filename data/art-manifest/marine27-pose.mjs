import {marine26LiftedPose,marine26Lift} from './marine26-lift.mjs';
// Optional immersion recovery: preserve horizontal sweep and lever length, adjust blade tip Y.
// blend 0 = lifted direction unchanged; 1 = original blade tip Y. No gameplay effect.
export function marine27Pose(args,blend=0){
 if(!Number.isFinite(blend)||blend<0||blend>1)throw Error('blend');
 const p=marine26LiftedPose(args),d=p.direction.slice();d[1]-=marine26Lift[args.kind]*blend/1.4;
 const x2=1-d[1]*d[1]-d[2]*d[2];if(x2<=0)throw Error('unreachable direction');d[0]=args.side*Math.sqrt(x2);
 const blade=p.pivot.map((x,i)=>x+1.4*d[i]),grip=p.pivot.map((x,i)=>x-.69*d[i]);return {...p,direction:d,blade,grip,immersion:Math.max(0,-blade[1]),blend};
}
