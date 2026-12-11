import * as T from 'three';
import {createSky as original} from './client/src/render/sky.ts';
import {createSky as v1} from './client/src/render/sky-candidate.ts';
import {createSky as v5} from './client/src/render/sky-v5-candidate.ts';
import {createSky as clearance} from './client/src/render/sky-v5-clearance-review.ts';
let clock=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
const cameras=[[0,0,0],[250,75,-430],[-600,-30,800],[1200,180,900]].map(p=>new T.Vector3(...p));
const times=Array.from({length:1440},(_,i)=>i/1440);
const qualities=['low','medium','high','ultra'];
const weather='clear';const totals={},reference=[];
for(const [name,create] of Object.entries({original,v1,v5,clearance})){
 const scene=new T.Scene(),rig=create(scene),shadow=rig.sun.shadow,cam=shadow.camera;
 cam.updateProjectionMatrix();
 const z={failedTimes:{},directionParity:0,maxDirectionError:0,cases:0,targetInside:0,boxInside:0,pointInside:0,points:0,finite:0,staticBudget:0,nearMin:Infinity,nearMax:0,farMin:Infinity,farMax:0,lightDistanceMin:Infinity,lightDistanceMax:0,projectionUpdates:0,maxDepthSpan:0};
 const before=JSON.stringify([shadow.mapSize.toArray(),cam.left,cam.right,cam.top,cam.bottom,shadow.bias,shadow.normalBias,shadow.radius,rig.sun.castShadow]);
 const oldUpdate=cam.updateProjectionMatrix.bind(cam);cam.updateProjectionMatrix=()=>{z.projectionUpdates++;oldUpdate();};
 for(const time of times)for(const q of qualities)for(const target of cameras){
  clock+=1000/60;rig.update(time,target,q,weather);scene.updateMatrixWorld(true);shadow.updateMatrices(rig.sun);cam.updateMatrixWorld(true);
  const distance=rig.sun.position.distanceTo(rig.sunTarget.position);const rotation=cam.quaternion;
  const direction=rig.sun.position.clone().sub(target).normalize();const disc=rig.celestial.clone().sub(target);if(name==='v1')reference.push({direction,disc});if(name==='clearance'){const ref=reference[z.cases],error=Math.max(direction.distanceTo(ref.direction),disc.distanceTo(ref.disc));z.maxDirectionError=Math.max(z.maxDirectionError,error);z.directionParity+=Number(error<1e-7);}
  const project=p=>p.clone().project(cam);const inside=p=>[p.x,p.y,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1+1e-7);
  z.cases++;z.targetInside+=Number(inside(project(target)));let all=true;
  for(const x of [-24,0,24])for(const y of [-24,0,24])for(const depth of [-40,0,40]){const p=new T.Vector3(x,y,depth).applyQuaternion(rotation).add(target);const ok=inside(project(p));z.points++;z.pointInside+=Number(ok);all&&=ok;}
  if(!all){const key=String(Math.round(time*1440));const f=z.failedTimes[key]??={count:0,distance,near:cam.near,far:cam.far};f.count++;}
  z.boxInside+=Number(all);z.finite+=Number(cam.projectionMatrix.elements.every(Number.isFinite)&&cam.near>=0.5&&cam.far>cam.near);z.staticBudget+=Number(before===JSON.stringify([shadow.mapSize.toArray(),cam.left,cam.right,cam.top,cam.bottom,shadow.bias,shadow.normalBias,shadow.radius,rig.sun.castShadow]));
  z.nearMin=Math.min(z.nearMin,cam.near);z.nearMax=Math.max(z.nearMax,cam.near);z.farMin=Math.min(z.farMin,cam.far);z.farMax=Math.max(z.farMax,cam.far);z.lightDistanceMin=Math.min(z.lightDistanceMin,distance);z.lightDistanceMax=Math.max(z.lightDistanceMax,distance);z.maxDepthSpan=Math.max(z.maxDepthSpan,cam.far-cam.near);
 }
 totals[name]=z;
}
console.log(JSON.stringify({three:T.REVISION,times:times.length,cameras:cameras.length,qualities,weather,boxHalfExtents:[24,24,40],totals},null,2));if(totals.clearance.boxInside!==totals.clearance.cases||totals.clearance.finite!==totals.clearance.cases||totals.clearance.staticBudget!==totals.clearance.cases||totals.clearance.directionParity!==totals.clearance.cases)process.exitCode=1;
