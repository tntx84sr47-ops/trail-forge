/** Standalone expression preview rig, deliberately separate from baked gameplay actors. */
import * as THREE from 'three';
import {ActorPerformance} from './actor-performance';
import type {PerformanceMode,PerformanceEmotion} from './actor-performance-data.mjs';

export function createPerformanceStudy(id:string,role:string){
 const root=new THREE.Group(),head=new THREE.Group(),chest=new THREE.Group(),gesture=new THREE.Group();
 root.add(chest,head,gesture);head.position.y=1.55;gesture.position.set(.23,1.27,0);
 const elder=role==='elder',smith=role==='smith';
 const skin=new THREE.MeshStandardMaterial({color:elder?0xb58d6c:0xc39a77,roughness:.79});
 const hair=new THREE.MeshStandardMaterial({color:elder?0xaaa59a:0x44352d,roughness:.94});
 const cloth=new THREE.MeshStandardMaterial({color:smith?0x705548:elder?0x6e7954:0x526e79,roughness:.91});
 const dark=new THREE.MeshStandardMaterial({color:0x302b26,roughness:.85});
 const mouthMat=new THREE.MeshStandardMaterial({color:0x744f43,roughness:.88});
 const materials=[skin,hair,cloth,dark,mouthMat];
 function mesh(g:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number){
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
 }
 function ball(parent:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number){
  const o=mesh(new THREE.SphereGeometry(1,12,8),m,parent,x,y,z);o.scale.set(sx,sy,sz);return o;
 }
 const w=smith?.157:.14;
 ball(head,skin,0,.035,0,w,.175,.133);
 ball(head,skin,0,-.063,.025,w*.76,.085,.115);
 ball(head,hair,0,.12,-.018,w*1.04,.105,.138);
 for(const s of [-1,1])ball(head,skin,s*w,.02,0,.023,.041,.027);
 ball(head,skin,0,.015,.136,.023,.035,.037);
 const eyes=[-1,1].map(s=>ball(head,dark,s*.055,.049,.125,.017,.012,.009));
 const brows=[-1,1].map(s=>mesh(new THREE.BoxGeometry(.045,.009,.009),hair,head,s*.055,.078,.124));
 const mouth=ball(head,mouthMat,0,-.055,.12,.033,.006,.009);
 ball(chest,skin,0,1.36,0,.059,.13,.055);
 ball(chest,cloth,0,1.09,0,smith?.26:.22,.30,.143);
 mesh(new THREE.CylinderGeometry(.17,.18,.30,9),dark,root,0,.74,0);
 for(const s of [-1,1]){
  mesh(new THREE.CapsuleGeometry(.070,.53,5,8),dark,root,s*.105,.39,0);
  ball(root,dark,s*.105,.075,.045,.085,.075,.145);
 }
 mesh(new THREE.CapsuleGeometry(.065,.27,5,8),cloth,root,-.225,1.07,0);
 ball(root,skin,-.225,.84,0,.052,.07,.052);
 mesh(new THREE.CapsuleGeometry(.065,.26,5,8),cloth,gesture,0,-.18,0);
 ball(gesture,skin,0,-.37,0,.052,.07,.052);
 const performance=new ActorPerformance(id,role,{eyes,brows,mouth,head,chest,gesture});
 return {root,step(dt:number,mode:PerformanceMode,emotion:PerformanceEmotion,yaw=0,pitch=0){return performance.step(dt,mode,emotion,yaw,pitch);},
  reset(){performance.reset();},dispose(){root.removeFromParent();root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});for(const m of materials)m.dispose();root.clear();}};
}
