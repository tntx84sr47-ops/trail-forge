import type {Game} from '@shared/index.ts';
import {environmentAt} from '../audio/env';
import type {Kind} from './particle-plan';
import type {GpuParticles} from './gpu-particles';
/** Sparse world emitters; never create meshes/lights per campfire or weather particle. */
export class WorldEmitters{
 private next=0;private ambientNext=0;private clock=0;private readonly stages=new Map<string,string>();private world?:Game;
 update(dt:number,g:Game,gpu:GpuParticles,drawCalls:number):void{
  if(this.world!==g){this.world=g;this.stages.clear();this.next=0;this.ambientNext=0;}
  this.clock+=dt;const s=g.state,p=s.player.position;const saver=s.batterySaver||s.quality==='low';
  if(this.clock>=this.next){this.next=this.clock+(saver?.6:.23);
   const c=s.camp;if((p.x-c.x)**2+(p.z-c.z)**2<22**2){const x=c.x+2.6,z=c.z-1.4,y=g.heightAt(c.x,c.z);gpu.emit('fire',x,y+.35,z,saver?2:4);gpu.emit('smoke',x,y+.75,z,1);if(!saver)gpu.emit('spark',x,y+.6,z,1,.6);}
   let fires=0;for(const b of s.builds){if((p.x-b.x)**2+(p.z-b.z)**2>24**2)continue;const stage=b.stage??'done',prev=this.stages.get(b.uid);if(prev!==undefined&&prev!=='done'&&stage==='done'){gpu.emit('dust',b.x,b.y+.2,b.z,20,1.2);gpu.emit('star',b.x,b.y+1,b.z,10);}this.stages.set(b.uid,stage);
    if(stage!=='done'||fires>=3)continue;if(b.id==='campfire'){gpu.emit('fire',b.x,b.y+.25,b.z,saver?1:3);gpu.emit('smoke',b.x,b.y+.6,b.z,1);fires++;}else if(b.id==='furnace'||b.villageBuildingType==='forge'){gpu.emit('smoke',b.x,b.y+(b.id==='furnace'?1.2:2.8),b.z,1);fires++;}}
   if(this.stages.size>1024)this.stages.clear();
  }
  if(saver||drawCalls>=145||this.clock<this.ambientNext)return;this.ambientNext=this.clock+.65;
  const night=s.timeOfDay<.22||s.timeOfDay>.78,nearWater=g.heightAt(p.x,p.z)<g.waterLevel+4;
  const env=environmentAt(p,s.builds,s.resources,nearWater);let kind:Kind;if(night&&nearWater)kind='firefly';else if(!night&&env==='forest')kind=Math.random()<.18?'butterfly':Math.random()<.3?'leaf':'pollen';else return;
  for(let i=0;i<3;i++){const x=p.x+(Math.random()-.5)*12,z=p.z+(Math.random()-.5)*12;gpu.emit(kind,x,g.heightAt(x,z)+.6+Math.random()*1.6,z,1);}
 }
}
