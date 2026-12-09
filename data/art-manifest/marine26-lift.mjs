import {buildMarine} from './marine16-geometry.mjs';
import {marine24Hardware} from './marine24-hardware.mjs';
import {marineOarPose} from './marine16-oar.mjs';
// Offline design proposal: offsets the entire static socket; does NOT build supporting risers.
// Existing authoritative sockets are unchanged. Requires WORLD and character contact review.
export const marine26Lift=Object.freeze({rowboat:.12,ferry:.06});
export function marine26LiftedBody(kind,lod,lift=marine26Lift[kind]){
 if(!Number.isFinite(lift)||lift<0||lift>.24)throw Error('lift');
 const m=buildMarine(kind,lod),sockets={...m.sockets};for(const k of ['oarL','oarR'])sockets[k]=sockets[k].map((v,i)=>v+(i===1?lift:0));
 return marine24Hardware({...m,sockets});
}
export function marine26LiftedPose(args,lift=marine26Lift[args.kind]){
 if(!Number.isFinite(lift)||lift<0||lift>.24)throw Error('lift');
 const p=marineOarPose(args),up=v=>v.map((x,i)=>x+(i===1?lift:0)),blade=up(p.blade);
 return {...p,pivot:up(p.pivot),grip:up(p.grip),blade,immersion:Math.max(0,-blade[1]),artOnly:true};
}
