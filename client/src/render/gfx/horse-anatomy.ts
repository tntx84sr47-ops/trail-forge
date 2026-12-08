/** HORSE-2 anatomy candidate. +X forward, metres, Y=0 at hoof soles.
 * Pure geometry construction. Deliberately separate from the live WORLD rig.
 */
import * as THREE from 'three';

export type HorseShape = {height:number; build:number; ageYears:number};
export type HorseAnatomy = {
 root:THREE.Group; trunk:THREE.Group; head:THREE.Group; neck:THREE.Group;
 legs:LegRig[]; coat:THREE.MeshStandardMaterial; points:THREE.MeshStandardMaterial;
 muzzle:THREE.MeshStandardMaterial; hair:THREE.MeshStandardMaterial; dispose():void;
};
export type LegRig = {hip:THREE.Group; knee:THREE.Group; ankle:THREE.Group; hoof:THREE.Mesh; upper:number; lower:number; hind:boolean};
const clamp=(v:number,a:number,b:number)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
type Ring=[number,number,number,number,number]; // longitudinal x, centre y/z, vertical/lateral radius
/** Closed anatomical surface using elliptical cross sections, not overlapping barrels. */
function loft(rings:Ring[],n=12):THREE.BufferGeometry{
 const pos:number[]=[],idx:number[]=[];
 for(const [x,y,z,ry,rz] of rings) for(let i=0;i<n;i++){
  const a=i*Math.PI*2/n;pos.push(x,y+Math.cos(a)*ry,z+Math.sin(a)*rz);
 }
 for(let j=0;j<rings.length-1;j++) for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c);
 }
 // first and last rings have a small flat cap, no degenerate zero-radius triangles.
 for(const j of [0,rings.length-1]){
  const r=rings[j]!,c=pos.length/3;pos.push(r[0],r[1],r[2]);
  for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;if(j===0)idx.push(c,b,a);else idx.push(c,a,b);}
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function horseDimensions(s:HorseShape){
 const adult=clamp(s.height,1.2,1.85);
 const age=clamp(s.ageYears,0,40),build=clamp(s.build,0,1);
 const growth=Math.min(1,.62+.38*age/3);
 const height=adult*growth;
 return {height, length:height*(1.06+.12*build), width:height*(.30+.12*build),
  leg:height*(age<1?.72:.65), head:height*(age<1?.37:.32), build};
}
export function buildHorseAnatomy(shape:HorseShape):HorseAnatomy{
 const d=horseDimensions(shape),h=d.height,l=d.length,w=d.width;
 const root=new THREE.Group(),trunk=new THREE.Group(),neck=new THREE.Group(),head=new THREE.Group();
 root.add(trunk);trunk.add(neck);neck.add(head);
 const coat=new THREE.MeshStandardMaterial({color:0x8a5533,roughness:.88});
 const points=new THREE.MeshStandardMaterial({color:0x603823,roughness:.87});
 const muzzle=new THREE.MeshStandardMaterial({color:0x30221e,roughness:.83});
 const hair=new THREE.MeshStandardMaterial({color:0x2d211c,roughness:.92});
 const hoofMat=new THREE.MeshStandardMaterial({color:0x282623,roughness:.74});
 const eyeMat=new THREE.MeshStandardMaterial({color:0x18110e,roughness:.32});
 const mesh=(parent:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0)=>{
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
 };
 const oval=(p:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
  const o=mesh(p,new THREE.SphereGeometry(1,10,7),m,x,y,z);o.scale.set(sx,sy,sz);return o;
 };
 const cy=h*.80;
 mesh(trunk,loft([
  [-l*.53,cy,0,h*.12,w*.20],[-l*.43,cy,0,h*.22,w*.44],[-l*.24,cy-h*.015,0,h*.22,w*.50],
  [0,cy-h*.02,0,h*.20,w*.49],[l*.23,cy,0,h*.20,w*.43],[l*.38,cy+h*.02,0,h*.18,w*.35],
  [l*.48,cy+h*.01,0,h*.11,w*.22]]),coat);
 neck.position.set(l*.30,h*.91,0);
 mesh(neck,loft([[0,-h*.10,0,h*.18,w*.36],[l*.09,h*.04,0,h*.19,w*.28],
  [l*.18,h*.18,0,h*.17,w*.22],[l*.25,h*.31,0,h*.12,w*.16],[l*.32,h*.36,0,h*.07,w*.12]]),coat);
 head.position.set(l*.29,h*.35,0);
 const q=d.head;
 mesh(head,loft([[-q*.22,0,0,q*.19,q*.15],[0,0,0,q*.27,q*.23],
  [q*.30,-q*.10,0,q*.22,q*.17],[q*.68,-q*.25,0,q*.13,q*.14],
  [q*.85,-q*.27,0,q*.11,q*.13]]),coat);
 oval(head,muzzle,q*.79,-q*.27,0,q*.13,q*.11,q*.14);
 for(const side of [-1,1]){
  oval(head,eyeMat,q*.06,q*.055,side*q*.216,q*.047,q*.044,q*.025);
  oval(head,points,q*.80,-q*.24,side*q*.12,q*.036,q*.024,q*.015);
  const ear=mesh(head,new THREE.ConeGeometry(q*.083,q*.31,7),coat,-q*.08,q*.32,side*q*.13);
  ear.rotation.z=.15;ear.rotation.x=side*.20;
 }
 // Front knees and rear hocks have separate pivots. All four feet start on the same plane.
 const legs:LegRig[]=[];
 for(let i=0;i<4;i++){
  const hind=i>=2,side=i%2===0?1:-1;
  const hip=new THREE.Group(),knee=new THREE.Group(),ankle=new THREE.Group();
  hip.position.set(l*(hind?-.35:.32),d.leg,side*w*(hind?.35:.33));
  trunk.add(hip);hip.add(knee);knee.add(ankle);
  const upper=d.leg*(hind?.53:.47),lower=d.leg-upper-h*.07;
  knee.position.y=-upper;ankle.position.y=-lower;
  const radius=h*(hind?.067:.052)*(1+.17*d.build);
  oval(hip,coat,0,-upper*.25,0,radius*1.12,upper*.48,radius);
  mesh(hip,new THREE.CylinderGeometry(radius*.80,h*.035,upper*.65,8),coat,0,-upper*.68,0);
  oval(knee,points,0,0,0,h*.041,h*.047,h*.040);
  mesh(knee,new THREE.CylinderGeometry(h*.034,h*.027,lower,8),points,0,-lower*.5,0);
  const hoof=mesh(ankle,new THREE.CylinderGeometry(h*.037,h*.048,h*.07,8),hoofMat,h*.008,-h*.035,0);
  legs.push({hip,knee,ankle,hoof,upper,lower,hind});
 }
 return {root,trunk,neck,head,legs,coat,points,muzzle,hair,dispose(){
  root.removeFromParent();root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
  for(const m of [coat,points,muzzle,hair,hoofMat,eyeMat])m.dispose();
 }};
}
/** Audit an actual loaded GLB without guessing its forward direction or bone names. */
export function inspectHorseAsset(root:THREE.Object3D,clips:readonly THREE.AnimationClip[]){
 root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3());
 const bones:string[]=[],meshes:string[]=[];
 root.traverse(o=>{if((o as THREE.Bone).isBone)bones.push(o.name);if((o as THREE.Mesh).isMesh)meshes.push(o.name);});
 return {size:size.toArray(),min:box.min.toArray(),max:box.max.toArray(),bones,meshes,
  clips:clips.map(c=>({name:c.name,duration:c.duration,tracks:c.tracks.map(t=>t.name)}))};
}
