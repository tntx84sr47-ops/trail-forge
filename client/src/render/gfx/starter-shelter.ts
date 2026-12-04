import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** Starter shelter: coherent A-frame, open entrance and restrained field equipment.
 * Visual-only; no storage, rewards or collision authority added.
 */
export function createStarterShelter():THREE.Group{
 const root=new THREE.Group();root.name='camp-tent';
 const fabric=new THREE.MeshStandardMaterial({color:0xc4ad7d,roughness:.94,side:THREE.DoubleSide,vertexColors:true});
 const trim=new THREE.MeshStandardMaterial({color:0x635a3b,roughness:.96,side:THREE.DoubleSide});
 const wood=new THREE.MeshStandardMaterial({color:0x77583d,roughness:.95});
 const floorMat=new THREE.MeshStandardMaterial({color:0x9d7750,roughness:.95});
 const blanket=new THREE.MeshStandardMaterial({color:0x747e69,roughness:1});
 const leather=new THREE.MeshStandardMaterial({color:0x5c4839,roughness:.97});
 const metal=new THREE.MeshStandardMaterial({color:0x49483e,roughness:.65,metalness:.35});
 const glass=new THREE.MeshStandardMaterial({color:0xe7b86e,emissive:0xe9a94f,emissiveIntensity:.35,roughness:.7});
 const bins=new Map<THREE.Material,THREE.BufferGeometry[]>();
 function part(g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const t=new THREE.Object3D();t.position.set(x,y,z);t.rotation.set(rx,ry,rz);t.updateMatrix();
  g.applyMatrix4(t.matrix);const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();
  for(const key of Object.keys(flat.attributes))if(key!=='position'&&key!=='normal')flat.deleteAttribute(key);
  if(m===fabric){
   const p=flat.getAttribute('position'),colors:number[]=[];
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=.93+.035*Math.sin(z*7.1+x*2.4)+.025*Math.sin(y*13.7+z*2.3);
    colors.push(k,k,k*.985);
   }
   flat.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  }
  const list=bins.get(m)??[];list.push(flat);bins.set(m,list);
 }
 const box=(w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number)=>part(new THREE.BoxGeometry(w,h,d),m,x,y,z);
 function face(v:number[],m:THREE.Material){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();part(g,m);}
 function beam(a:THREE.Vector3,b:THREE.Vector3,r:number,m:THREE.Material){
  const dir=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,dir.length(),8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));const p=a.clone().add(b).multiplyScalar(.5);part(g,m,p.x,p.y,p.z);
 }
 // Consistent 2.8 m wide x 3.5 m deep x 2.2 m tall shell. Front faces +Z.
 const w=1.4,h=2.2,d=1.75;
 for(const sign of [-1,1]){
  const x=sign*w;
  // Fabric is a tensioned surface, not a flat slab. Edges meet poles exactly.
  const roof=(u:number,v:number)=>{
   const sag=.055*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
   const folds=.018*Math.sin(v*Math.PI*8)*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
   return [x*u,h-(h-.08)*u-sag+folds,-d+2*d*v];
  };
  const vertices:number[]=[];
  for(let i=0;i<10;i++)for(let j=0;j<24;j++){
   const a=roof(i/10,j/24),b=roof((i+1)/10,j/24),c=roof((i+1)/10,(j+1)/24),e=roof(i/10,(j+1)/24);
   vertices.push(...a,...b,...c,...a,...c,...e);
  }
  face(vertices,fabric);
  // Raised seams across the roof; no paper-thin floating edges.
  for(const z of [-d,-.58,.58,d])beam(new THREE.Vector3(0,h+.012,z),new THREE.Vector3(x,.092,z),.021,trim);
  beam(new THREE.Vector3(x,.085,-d),new THREE.Vector3(x,.085,d),.025,trim);
  // Front flap folded outward, leaving a legible central opening.
  face([0,h,d,x,.08,d,sign*.56,.08,d+.12,0,h,d,sign*.56,.08,d+.12,sign*.43,1.0,d+.14],fabric);
  beam(new THREE.Vector3(0,h,d+.02),new THREE.Vector3(sign*.56,.08,d+.14),.022,trim);
  // Short guy lines tucked at the rear only, out of the spawn path.
  beam(new THREE.Vector3(x,.35,-d+.2),new THREE.Vector3(sign*1.85,.09,-d-.18),.012,trim);
  box(.07,.22,.07,wood,sign*1.85,.11,-d-.18);
 }
 face([-w,.08,-d,w,.08,-d,0,h,-d],fabric);
 beam(new THREE.Vector3(0,.08,-d),new THREE.Vector3(0,h,-d),.045,wood);
 beam(new THREE.Vector3(0,h,-d-.1),new THREE.Vector3(0,h,d+.1),.05,wood);
 for(const z of [-d,d])for(const sign of [-1,1])beam(new THREE.Vector3(sign*w,.06,z),new THREE.Vector3(0,h,z),.038,wood);
 for(let i=0;i<12;i++)box(2.62,.06,.274,floorMat,0,.045,-1.53+i*.277);
 // Interior bedroll and tied travel pack, purely decorative.
 box(.75,.14,1.65,blanket,-.70,.15,-.48);box(.64,.12,.32,fabric,-.70,.25,-1.08);
 box(.45,.38,.48,leather,.80,.23,-.95);
 for(const x of [.67,.93])box(.045,.40,.50,trim,x,.23,-.95);
 // A rolled spare cloth and tied blanket tell the story of a temporary expedition.
 part(new THREE.CylinderGeometry(.13,.13,.48,12),blanket,-.94,.17,-1.40,0,0,Math.PI/2);
 for(const x of [-1.08,-.80])part(new THREE.CylinderGeometry(.136,.136,.025,12),trim,x,.17,-1.40,0,0,Math.PI/2);
 // Small crate beside the front left, kept within original shelter envelope.
 box(.48,.36,.43,wood,-.95,.25,1.05);
 for(const z of [.85,1.25])box(.50,.045,.04,floorMat,-.95,.43,z);
 // Lantern at the doorway, emissive only: no extra light pass.
 box(.19,.05,.19,metal,1.01,.46,1.1);box(.14,.19,.14,glass,1.01,.58,1.1);box(.19,.05,.19,metal,1.01,.70,1.1);
 for(const [mat,geos] of bins){const g=mergeGeometries(geos,false);for(const q of geos)q.dispose();if(!g)throw Error('starter shelter merge failed');const mesh=new THREE.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
 return root;
}
