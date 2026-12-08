import * as THREE from 'three';

/** Decorative forge activity layer; attach to station-provided sockets, not
 * guessed world locations. No actual fire, heat, fuel or recipe mechanics. */
export interface ForgeArtSockets{bellows:THREE.Object3D;coals:THREE.Object3D}
export interface ForgeArtState{working:boolean;beat:number;visible:boolean;dt:number;hot:boolean}
export class ForgeStationArt {
 readonly bellows=new THREE.Group();
 readonly coals=new THREE.Group();
 private readonly owned=new Set<THREE.Material>();
 private readonly fold:THREE.Group;
 private readonly glow:THREE.MeshStandardMaterial;
 private compression=0;
 private heat=0;
 constructor(sockets:ForgeArtSockets){
   const mat=(color:string,roughness=.86)=>{
     const m=new THREE.MeshStandardMaterial({color,roughness});this.owned.add(m);return m;
   };
   const wood=mat('#6a4b32'), leather=mat('#48362a'), edge=mat('#785743');
   this.glow=mat('#38271d',.94);this.glow.emissive.set('#cf5320');this.glow.emissiveIntensity=0;
   const plate=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material,parent:THREE.Group)=>{
     const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
   };
   this.bellows.name='art-forge-bellows';this.coals.name='art-forge-coals';
   plate(.28,.055,.42,0,.025,0,wood,this.bellows);
   this.fold=new THREE.Group();this.fold.position.y=.055;this.bellows.add(this.fold);
   for(let i=0;i<3;i++)plate(.25,.035,.36,0,.03+i*.045,0,i%2?edge:leather,this.fold);
   plate(.28,.045,.42,0,.17,0,wood,this.fold);
   // One instanced ember surface; no new light or particle emitter.
   const ember=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.045,0),this.glow,12);
   const matrix=new THREE.Matrix4();
   for(let i=0;i<12;i++){
     matrix.makeTranslation((i%4-1.5)*.083,.012+(i%3)*.008,(Math.floor(i/4)-1)*.08);
     ember.setMatrixAt(i,matrix);
   }
   ember.instanceMatrix.needsUpdate=true;this.coals.add(ember);
   sockets.bellows.add(this.bellows);sockets.coals.add(this.coals);
 }
 update(state:ForgeArtState):void{
   this.bellows.visible=this.coals.visible=state.visible;
   if(!state.visible||!Number.isFinite(state.dt)||state.dt<=0)return;
   const dt=Math.min(state.dt,.1),t=Number.isFinite(state.beat)?Math.max(0,Math.min(1,state.beat)):0;
   const pulse=state.working?Math.sin(Math.PI*t)**2:0;
   this.compression+=(pulse-this.compression)*(1-Math.exp(-dt*9));
   this.heat+=((state.hot?1:0)-this.heat)*(1-Math.exp(-dt*2));
   this.fold.scale.y=1-.38*this.compression;
   this.glow.emissiveIntensity=this.heat*(.40+.55*this.compression);
 }
 dispose():void{
   for(const root of [this.bellows,this.coals]){
     root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});root.removeFromParent();
   }
   for(const m of this.owned)m.dispose();this.owned.clear();
 }
}
