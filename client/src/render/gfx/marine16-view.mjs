// Opt-in MARINE-08 renderer adapter. WORLD/LEAD must approve hook; no main imports.
import * as THREE from 'three';
import {buildMarine,buildOar} from '../../../../data/art-manifest/marine16-geometry.mjs';
import {indexMarineMesh,MarineBoatPresentation} from '../../../../data/art-manifest/marine16-presentation.mjs';
function geometry(mesh){
 const m=indexMarineMesh(mesh),g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(m.positions,3));
 g.setAttribute('normal',new THREE.BufferAttribute(m.normals,3));
 g.setAttribute('color',new THREE.BufferAttribute(m.colors,3));
 g.setIndex(new THREE.BufferAttribute(m.indices,1));g.computeBoundingSphere();return g;
}
export class Marine16View{
 constructor({materialBundle=null,geometryFactory=geometry}={}){
  this.group=new THREE.Group();this.group.name='marine16-opt-in';this.model=new MarineBoatPresentation();
  this.materialBundle=materialBundle;this.material=materialBundle?.material??new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:0});
  this.geos=new Map();this.batches=new Map();this.dummy=new THREE.Object3D();this.local=new THREE.Matrix4();this.world=new THREE.Matrix4();this.direction=new THREE.Vector3();this.negY=new THREE.Vector3(0,-1,0);this.disposed=false;
  for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid'])this.geos.set(kind+'-'+lod,geometryFactory(buildMarine(kind,lod)));
  // One mid oar geometry for all boats, independent of body LOD.
  this.geos.set('oars',geometryFactory(buildOar('mid')));
 }
 ensure(key,n){
  let b=this.batches.get(key);if(!n){if(b){b.mesh.count=0;b.mesh.visible=false;}return null;}
  if(!b||b.capacity<n){if(b){this.group.remove(b.mesh);b.mesh.dispose();}let cap=b?.capacity??1;while(cap<n)cap*=2;
   const mesh=new THREE.InstancedMesh(this.geos.get(key),this.material,cap);mesh.name='marine16-'+key;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.castShadow=false;mesh.receiveShadow=false;this.group.add(mesh);b={mesh,capacity:cap};this.batches.set(key,b);}
  b.mesh.visible=true;b.mesh.count=n;return b.mesh;
 }
 bodyMatrix(b,target){const d=this.dummy;d.position.set(b.x,b.y,b.z);d.rotation.set(0,b.yaw,0);d.scale.setScalar(1);d.updateMatrix();target.copy(d.matrix);}
 update(boats,frame){
  if(this.disposed)throw Error('disposed marine16');const data=this.model.update(boats,frame);
  for(const [key,rows] of Object.entries(data.buckets)){const im=this.ensure(key,rows.length);if(!im)continue;for(const [i,b] of rows.entries()){this.bodyMatrix(b,this.world);im.setMatrixAt(i,this.world);}im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();}
  const im=this.ensure('oars',data.oars.length);if(im){for(const [i,o] of data.oars.entries()){
   this.bodyMatrix(o.body,this.world);const d=this.dummy;d.position.fromArray(o.pivot);d.quaternion.setFromUnitVectors(this.negY,this.direction.fromArray(o.direction));d.scale.setScalar(1);d.updateMatrix();this.local.multiplyMatrices(this.world,d.matrix);im.setMatrixAt(i,this.local);
  }im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();}
  return data.stats;
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const b of this.batches.values()){this.group.remove(b.mesh);b.mesh.dispose();}for(const g of this.geos.values())g.dispose();if(this.materialBundle)this.materialBundle.dispose();else this.material.dispose();this.batches.clear();this.geos.clear();this.model.reset();}
}
// Explicit gate, defaults off. Caller retains existing piers and must suppress only old boat bodies/oars.
export function marine16Enabled(search){return new URLSearchParams(search).get('marine16')==='1';}
