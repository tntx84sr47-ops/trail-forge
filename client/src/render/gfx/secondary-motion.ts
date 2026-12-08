/** Optional presentation adapter. Bind only dedicated accessory pivots, never gameplay bones. */
import type {Object3D} from 'three';
import {springStep,secondaryTargets,type SecondaryTargets} from './secondary-motion-data.mjs';
type Channel=keyof SecondaryTargets;
type Bindings=Partial<Record<'hair'|'cloth'|'bag',Object3D>>;
type Axis={x:number;z:number};
const CHANNELS:Channel[]=['hairPitch','hairRoll','clothPitch','clothRoll','bagPitch','bagRoll'];
const RATE:Record<Channel,number>={hairPitch:2.1,hairRoll:2.1,clothPitch:1.7,clothRoll:1.7,bagPitch:3.2,bagRoll:3.2};
export class SecondaryArtMotion{
 private state=new Map<Channel,{x:number;v:number}>(CHANNELS.map(k=>[k,{x:0,v:0}]));
 private rest:Partial<Record<keyof Bindings,Axis>>={};
 private phase=0;
 private readonly bindings:Bindings;constructor(bindings:Bindings){this.bindings=bindings;
  for(const k of ['hair','cloth','bag'] as const){const b=bindings[k];if(b)this.rest[k]={x:b.rotation.x,z:b.rotation.z};}
 }
 update(speed:number,accel:number,turn:number,wind:number,dt:number){
  dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
  this.phase=(this.phase+dt*(2+Math.max(0,Math.min(12,Number.isFinite(speed)?speed:0))*1.5))%(2*Math.PI);
  const target=secondaryTargets(speed,accel,turn,wind,this.phase);
  for(const k of CHANNELS){const s=this.state.get(k)!;[s.x,s.v]=springStep(s.x,s.v,target[k],RATE[k],dt);}
  for(const k of ['hair','cloth','bag'] as const){
   const b=this.bindings[k],r=this.rest[k];if(!b||!r)continue;
   b.rotation.x=r.x+this.state.get(k+'Pitch' as Channel)!.x;
   b.rotation.z=r.z+this.state.get(k+'Roll' as Channel)!.x;
  }
 }
 reset(){this.phase=0;for(const s of this.state.values())s.x=s.v=0;for(const k of ['hair','cloth','bag'] as const){const b=this.bindings[k],r=this.rest[k];if(b&&r){b.rotation.x=r.x;b.rotation.z=r.z;}}}
}
