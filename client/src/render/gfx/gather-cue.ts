import * as THREE from 'three';
import type {Game} from '@shared/index.ts';
import {selectGatherTarget,gatherToolFits} from '@shared/gather-target.ts';
import {BALANCE} from '@shared/balance.ts';
import {nearestSignpost} from '@shared/travel.ts';
/** A single terrain-conforming, depth-tested tool hint. No HUD sprite over the hero. */
export class GatherCue{
 readonly mesh:THREE.Mesh;
 private readonly geo:THREE.BufferGeometry;
 private readonly mat:THREE.MeshBasicMaterial;
 private key='';
 private alpha=0;
 private sampleT=0;
 private lastTool:string|null|undefined;
 private target:import('@shared/types.ts').ResourceNode|null=null;
 private anchorX=Infinity;
 private anchorZ=Infinity;
 constructor(scene:THREE.Scene){
  this.geo=new THREE.RingGeometry(.19,.27,32,1);this.geo.rotateX(-Math.PI/2);
  this.mat=new THREE.MeshBasicMaterial({color:0xf4dfab,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  this.mesh=new THREE.Mesh(this.geo,this.mat);this.mesh.name='gather-target-cue';this.mesh.visible=false;scene.add(this.mesh);
 }
 update(game:Game,dt:number){
  const s=game.state,p=s.player,tool=s.hotbar[s.hotbarIndex];
  const nearNpc=s.npcs.some(n=>Math.hypot(n.x-p.position.x,n.z-p.position.z)<=(n.hostile?3.6:2.5));
  const enabled=!s.panel&&!s.dialog&&!p.mounted&&!p.aiming&&!p.sprinting&&Math.hypot(p.velocity.x,p.velocity.z)<=BALANCE.gather.cancelMoveSpeed&&!nearNpc&&!nearestSignpost(s);
  if(!enabled){this.alpha=0;this.mesh.visible=false;this.key='';this.target=null;this.sampleT=0;return;}
  this.sampleT-=Math.max(0,dt);
  if(this.sampleT<=0||this.lastTool!==tool){
   this.target=selectGatherTarget(s.resources,p.position,tool);this.lastTool=tool;this.sampleT=.10;
  }
  const node=this.target&&this.target.hp>0&&gatherToolFits(this.target.kind,tool)&&Math.hypot(this.target.x-p.position.x,this.target.z-p.position.z)<=BALANCE.gather.maxRange?this.target:null;
  // In-progress work takes precedence, provided its tool and reach remain valid.
  const work=enabled&&p.work?s.resources.find(n=>n.id===p.work?.nodeId&&n.hp>0&&gatherToolFits(n.kind,tool)&&Math.hypot(n.x-p.position.x,n.z-p.position.z)<=BALANCE.gather.maxRange):undefined;
  const target=work??node;
  if(!target){this.alpha=0;this.mesh.visible=false;this.key='';return;}
  const key=[s.seed,s.mapId,target.id,target.x,target.z].join('|');
  if(key!==this.key){
   this.key=key;this.alpha=0;this.anchorX=Infinity;this.anchorZ=Infinity;
   // Place the cue just outside the node on the approach side, not inside its trunk/rock.
  }
  const dx=p.position.x-target.x,dz=p.position.z-target.z,d=Math.hypot(dx,dz);
  if(d<.85){this.mesh.visible=false;this.alpha=0;return;}
  const offset=target.kind==='tree'?.75:target.kind==='stone'?.65:.42;
  const x=target.x+dx/d*offset,z=target.z+dz/d*offset;
  if(Math.hypot(x-this.anchorX,z-this.anchorZ)>.06){
   this.anchorX=x;this.anchorZ=z;
   const y=game.heightAt(x,z);this.mesh.position.set(x,y+.045,z);
   const pos=this.geo.attributes.position;
   for(let i=0;i<pos.count;i++){const a=pos.getX(i),b=pos.getZ(i);pos.setY(i,game.heightAt(x+a,z+b)-y);}
   pos.needsUpdate=true;this.geo.computeBoundingSphere();
  }
  this.alpha=Math.min(1,this.alpha+Math.max(0,dt)/.15);
  this.mat.opacity=(work?.nodeId===target.id ? .58 : .38)*this.alpha;
  this.mesh.visible=true;
 }
 dispose(){this.mesh.removeFromParent();this.geo.dispose();this.mat.dispose();}
}
