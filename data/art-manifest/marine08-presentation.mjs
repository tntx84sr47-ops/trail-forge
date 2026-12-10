// MARINE-08 opt-in presentation data. No world writes, no independent gameplay rules.
import {marineOarPose} from './marine06-waterfx.mjs';
export function indexMarineMesh(m){
 const positions=[],normals=[],colors=[],indices=[],seen=new Map();
 if(m.positions.length%9||m.normals.length!==m.positions.length||m.colors.length!==m.positions.length)throw Error("mesh attributes");
 for(let i=0;i<m.positions.length;i+=3){
 const p=m.positions.slice(i,i+3).map(Math.fround),n=m.normals.slice(i,i+3).map(Math.fround),c=m.colors.slice(i,i+3).map(Math.fround),key=[...p,...n,...c].join(",");
 let ix=seen.get(key);if(ix===undefined){ix=positions.length/3;seen.set(key,ix);positions.push(...p);normals.push(...n);colors.push(...c);}indices.push(ix);
 }
 if(positions.length/3>65535)throw Error("16 bit index budget");
 return {positions:Float32Array.from(positions),normals:Float32Array.from(normals),colors:Float32Array.from(colors),indices:Uint16Array.from(indices),triangles:indices.length/3,bytes:(positions.length+normals.length+colors.length)*4+indices.length*2};
}
export function marineBoatKind(b){return b.owner.startsWith("village:")?"ferry":"rowboat";}
export function marineBoatOccupied(b){return !!(b.rower||b.passenger||b.riders?.length||b.horses?.length||b.cart||Object.values(b.led??{}).some(a=>a?.length));}
export function marineLod(distance,previous="mid",quality="mobile"){
 if(!Number.isFinite(distance)||distance<0||!["near","mid"].includes(previous)||!["mobile","high"].includes(quality))throw Error("lod input");
 const threshold=quality==="high"?24:12;return previous==="near"?(distance>threshold+4?"mid":"near"):(distance<threshold?"near":"mid");
}
export class MarineBoatPresentation{
 constructor(){this.cache=new Map();}
 reset(){this.cache.clear();}
 update(boats,{time,camera,waterY,quality="mobile"}){
 if(!Number.isFinite(time)||!Number.isFinite(waterY)||![camera.x,camera.z].every(Number.isFinite)||!["mobile","high"].includes(quality))throw Error("frame");
 const buckets={"rowboat-near":[],"rowboat-mid":[],"ferry-near":[],"ferry-mid":[]},oars=[],seen=new Set();
 for(const b of boats??[]){
 if(!b||typeof b.id!=="string"||seen.has(b.id)||typeof b.owner!=="string"||![b.x,b.z,b.yaw].every(Number.isFinite))continue;
 seen.add(b.id);const kind=marineBoatKind(b),old=this.cache.get(b.id),surface=Number.isFinite(b.y)?b.y:waterY,dist=Math.hypot(b.x-camera.x,b.z-camera.z),lod=marineLod(dist,old?.kind===kind?old.lod:"mid",quality),occupied=marineBoatOccupied(b);
 const dt=old?time-old.time:0,delta=old?Math.hypot(b.x-old.x,b.z-old.z):0,angle=old?Math.abs(Math.atan2(Math.sin(b.yaw-old.yaw),Math.cos(b.yaw-old.yaw))):0,nominal=kind==="ferry"?3.5:4.2,valid=old&&old.kind===kind&&dt>0&&dt<=.5&&delta<=Math.max(1,nominal*dt*2.5)&&angle<=1.35;
 const repeated=old&&old.kind===kind&&dt===0&&delta===0&&angle===0;
 const speed=valid?Math.min(nominal,delta/dt):0,target=b.rower?Math.max(0,Math.min(1,(speed-.08)/.65)):0;
 const effort=b.rower?(repeated?old.effort:valid?old.effort+(target-old.effort)*(1-Math.exp(-dt*12)):0):0;
 const phase=repeated?old.phase:valid?old.phase+dt*(.45+.45*effort):0;
 const body={id:b.id,kind,lod,x:b.x,y:surface,z:b.z,yaw:b.yaw,occupied,effort};
 // Keep all rider-relative geometry at canonical surface. No scale, offset or bob.
 buckets[kind+"-"+lod].push(body);
 for(const side of [-1,1]){const o=marineOarPose({kind,side,phase,effort});oars.push({id:b.id,side,body,pivot:o.pivot,direction:o.direction,effort,phase});}
 this.cache.set(b.id,{kind,lod,time,x:b.x,z:b.z,yaw:b.yaw,phase,effort});
 }
 for(const id of this.cache.keys())if(!seen.has(id))this.cache.delete(id);
 const bodyBatches=Object.values(buckets).filter(a=>a.length).length;
 return {buckets,oars,stats:{boats:seen.size,bodyBatches,oarBatches:oars.length?1:0,estimatedDraws:bodyBatches+(oars.length?1:0)}};
 }
}
