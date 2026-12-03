import * as THREE from 'three';
import {animalRate,freshAnimalSample,PoseGate,sampleAnimal} from './animal-motion';
/** Only parts explicitly listed here survive the static merge. No new materials per frame. */
export function dynamicPart(g:THREE.Group,o:THREE.Object3D):void {
  const list=(g.userData.motionParts??=[]) as THREE.Object3D[];list.push(o);
}
export function legPivot(g:THREE.Group,m:THREE.Mesh,length:number,index:number):THREE.Group{
  const pivot=new THREE.Group();pivot.position.copy(m.position);pivot.position.y+=length/2;
  m.position.set(0,-length/2,0);g.remove(m);pivot.add(m);g.add(pivot);dynamicPart(g,m);
  const legs=(g.userData.motionLegs??=[]) as THREE.Object3D[];legs[index]=pivot;return pivot;
}
/** Low-poly quad additions: actual four legs, head pivot, and existing body remains baked. */
export function quadParts(g:THREE.Group,body:THREE.Mesh,head:THREE.Mesh,scale:number):void {
  const h=.48*scale;const geo=new THREE.CylinderGeometry(.055*scale,.045*scale,h,5);const material=body.material;
  const pos=[[.28,.15],[.28,-.15],[-.30,.15],[-.30,-.15]];
  for(let i=0;i<4;i++){const m=new THREE.Mesh(geo,material);m.position.set(pos[i]![0]!*scale,h/2,pos[i]![1]!*scale);legPivot(g,m,h,i);}
  dynamicPart(g,head);g.userData.motionHead=head;
}
export interface FaunaState {x:number;y:number;z:number;yaw:number;fear?:number;anim?:string}
export class AnimalRigMotion {
  private readonly root:THREE.Group;private readonly kind:string;private readonly gate=new PoseGate();private readonly sample=freshAnimalSample();
  private have=false;private x=0;private y=0;private z=0;private speed=0;private vertical=0;private phase=0;
  private readonly legs:THREE.Object3D[];private readonly head?:THREE.Object3D;private readonly tail?:THREE.Object3D;
  private readonly wingL?:THREE.Object3D;private readonly wingR?:THREE.Object3D;private readonly tailRest:number;private readonly headRest:number;
  constructor(root:THREE.Group,kind:string){this.root=root;this.kind=kind;this.legs=root.userData.motionLegs??[];this.head=root.userData.motionHead;this.tail=root.userData.motionTail;this.wingL=root.userData.wingL;this.wingR=root.userData.wingR;this.tailRest=this.tail?.rotation.y??0;this.headRest=this.head?.rotation.y??0;}
  get movementSpeed():number{return this.speed;}
  update(s:FaunaState,dt:number,distance:number,baseY=s.y):void {
    const d=this.have?Math.hypot(s.x-this.x,s.z-this.z):0;const v=dt>0&&d<Math.max(1,dt*18)?d/dt:0;
    this.speed+=(v-this.speed)*Math.min(1,dt*8);this.vertical+=((this.have&&dt>0?clampY((s.y-this.y)/dt):0)-this.vertical)*Math.min(1,dt*5);
    this.x=s.x;this.y=s.y;this.z=s.z;this.have=true;
    this.phase+=dt*animalRate(this.kind,this.speed,s.fear??0);
    const tick=this.gate.tick(dt,distance);
    if(tick>0){sampleAnimal(this.sample,this.kind,this.phase,this.speed,s.fear??0,this.vertical);const p=this.sample;
      if(this.legs[0])this.legs[0].rotation.z=p.leg0;if(this.legs[1])this.legs[1].rotation.z=p.leg1;if(this.legs[2])this.legs[2].rotation.z=p.leg2;if(this.legs[3])this.legs[3].rotation.z=p.leg3;
      if(this.head)this.head.rotation.y=this.headRest+p.head;if(this.tail)this.tail.rotation.y=this.tailRest+p.tail;
      if(this.wingL)this.wingL.rotation.x=p.wing;if(this.wingR)this.wingR.rotation.x=-p.wing;
    }
    const p=this.sample;this.root.position.set(s.x,baseY+p.bob,s.z);// Procedural animals have +X forward; simulation yaw has +Z forward.
    this.root.rotation.set(p.roll,s.yaw-Math.PI/2,p.pitch);
  }
}
function clampY(x:number):number{return Math.max(-8,Math.min(8,x));}
export function faunaMotion(g:THREE.Group,kind:string):AnimalRigMotion{return (g.userData.g2Motion??=new AnimalRigMotion(g,kind)) as AnimalRigMotion;}
/** Reparent close head ornaments before baking; static body remains merged. */
export function finishQuadHead(g:THREE.Group):void {
  const head=g.userData.motionHead as THREE.Object3D|undefined;if(!head||!g.userData.motionLegs)return;
  const parts=(g.userData.motionParts??[]) as THREE.Object3D[];
  const extra=g.children.filter(o=>o!==head&&(o as THREE.Mesh).isMesh&&!parts.includes(o)&&o.position.x>=head.position.x*.7&&o.position.y>=head.position.y*.75);
  if(!extra.length)return;
  g.updateMatrixWorld(true);for(const o of extra){head.attach(o);dynamicPart(g,o);}
}
