import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORKSHOP_SPEC, type WorkshopId, type WorkshopMode } from './workshop-art-spec.ts';

export interface WorkshopActivityState {
 working:boolean; progress:number; duration:number; hot:boolean; dt:number;
}
const BEAT=.6; // existing actors/craft-motion.ts CRAFT_BEAT
const finite=(x:number)=>Number.isFinite(x)?x:0;
const unit=(x:number)=>Math.max(0,Math.min(1,finite(x)));
/** Geometry only. Activity is an observation of real jobs, not a new timer.
 * Never signals a craft completion, emits particles, creates lights or grants XP. */
export class WorkshopActivityArt {
 readonly group=new THREE.Group();
 private readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 private readonly origin=new THREE.Vector3();
 private blend=0;
 private heat=0;
 private readonly id:WorkshopId;private readonly mode:WorkshopMode;constructor(id:WorkshopId,mode:WorkshopMode){this.id=id;this.mode=mode;
   const [w,h,d]=WORKSHOP_SPEC[id].size;
   const parts:THREE.BufferGeometry[]=[];
   const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
     const g=new THREE.BoxGeometry(sx,sy,sz);g.translate(x,y,z);parts.push(g);
   };
   const roller=(x:number,y:number,z:number,r:number,len:number)=>{
     const g=new THREE.CylinderGeometry(r,r,len,10);g.rotateZ(Math.PI/2);g.translate(x,y,z);parts.push(g);
   };
   let color='#927653';
   if(id==='furnace'){
     // Emissive coals in existing mouth; no actual fire or second forge rig.
     for(let i=0;i<5;i++){
       const g=new THREE.DodecahedronGeometry(.036,0);
       g.translate((i-2)*.064,(i%2)*.018,0);parts.push(g);
     }
     this.origin.set(0,-h*.13-.026,d*.5);color='#473025';
   }else if(id==='campfire'){
     // Lid knob is the moving silhouette, not a second pot.
     roller(0,0,0,.035,.085);box(0,-.019,0,.085,.02,.045);
     this.origin.set(0,.245,0);color='#655849';
   }else{
     this.origin.set(0,h*.5+.045,-d*.13);
     switch(mode){
       case 'textile':
         roller(0,0,0,.035,w*.25);for(const s of [-1,1])box(s*w*.14,0,0,.035,.06,.045);
         color='#b8a989';break;
       case 'leather':
         box(0,0,0,w*.22,.025,.14);box(0,.019,0,w*.19,.012,.12);color='#a78154';break;
       case 'carpentry':
         box(0,0,0,w*.19,.055,.08);box(0,.031,0,w*.13,.025,.06);color='#7d5b3e';break;
       default:
         box(0,0,0,w*.16,.035,.12);color='#96816a';break;
     }
   }
   const geo=mergeGeometries(parts,false)!;for(const g of parts)g.dispose();
   const material=new THREE.MeshStandardMaterial({color,roughness:.86,metalness:0});
   if(id==='furnace')material.emissive.set('#d75e26');
   this.mesh=new THREE.Mesh(geo,material);
   this.mesh.position.copy(this.origin);this.mesh.castShadow=false;this.mesh.raycast=()=>{};
   this.group.name='workshop-activity:'+id+':'+mode;this.group.add(this.mesh);
   this.group.visible=false;
 }
 update(s:WorkshopActivityState):void{
   const dt=Math.min(.1,Math.max(0,finite(s.dt)));
   this.blend+=(Number(s.working)-this.blend)*(1-Math.exp(-dt*10));
   this.heat+=(Number(s.hot)-this.heat)*(1-Math.exp(-dt*3));
   const progress=Math.max(0,Math.min(Math.max(0,finite(s.duration)),finite(s.progress)));
   const phase=(progress/BEAT)%1, pulse=Math.sin(Math.PI*unit(phase))**2*this.blend;
   this.group.visible=this.id==='furnace'?this.heat>.01:this.blend>.015;
   this.mesh.position.copy(this.origin);this.mesh.rotation.set(0,0,0);
   if(this.id==='furnace'){
     this.mesh.material.emissiveIntensity=this.heat*(.45+.65*pulse);
   }else if(this.id==='campfire'){
     this.mesh.position.y+=.025*pulse;this.mesh.rotation.z=.08*pulse;
   }else if(this.mode==='textile'){
     this.mesh.rotation.x=phase*Math.PI*2*this.blend;
   }else if(this.mode==='carpentry'){
     this.mesh.position.x+=.055*Math.sin(phase*Math.PI*2)*this.blend;
   }else{
     this.mesh.position.y+=.018*pulse;this.mesh.rotation.z=.045*pulse;
   }
 }
 dispose():void{this.mesh.geometry.dispose();this.mesh.material.dispose();this.group.removeFromParent();}
}
