import * as THREE from 'three';
import {loft,ring,hexRGB} from './anatomy-surface.ts';
import {anatomicalMesh} from './anatomy-mesh.ts';
import {BAY,type HorseAnatomyPalette} from './horse-anatomy-model.ts';
import {skinnedLegSurface,legSkinWeights,KNEE_Y,kneeWeight} from './horse-leg-skin-model.ts';
import {equineLegIK,type HoofSample} from './actor-motion-study.ts';
/** One deforming leg mesh + hoof. Owns its skeleton, not the actor's root.
 * Bind in neutral local pose before attaching to scaled horse root. */
export class SkinnedHorseLeg{
 readonly group=new THREE.Group();
 readonly mesh:THREE.SkinnedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 private readonly upper=new THREE.Bone();
 private readonly lower=new THREE.Bone();
 private readonly foot=new THREE.Group();
 private readonly index:number;
 constructor(index:number,p:HorseAnatomyPalette=BAY,detail:'near'|'mid'='near'){
   this.index=index;
   const source=skinnedLegSurface(index>=2,p,detail),m=anatomicalMesh(source,.78,'coat',detail);
   const g=m.geometry,positions=g.getAttribute('position');
   const weights=legSkinWeights(source);
   // The material builder duplicates seam vertices, so extend weights by
   // position rather than assuming the source and render vertex counts agree.
   const ids=new Uint16Array(positions.count*4),ws=new Float32Array(positions.count*4);
   ids.set(weights.indices);ws.set(weights.weights);
   for(let i=source.positions.length/3;i<positions.count;i++){
     const w=kneeWeight(positions.getY(i));ids[i*4+1]=1;ws[i*4]=1-w;ws[i*4+1]=w;
   }
   g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
   g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(ws,4));
   this.mesh=new THREE.SkinnedMesh(g,m.material);
   this.mesh.name='art-equine-skinned-leg';this.mesh.castShadow=true;this.mesh.receiveShadow=true;
   this.lower.position.y=KNEE_Y;this.upper.add(this.lower);this.mesh.add(this.upper);
   this.foot.position.y=-.55;this.lower.add(this.foot);
   const hoof=loft([ring(.025,-.13,0,.075,.083),ring(.018,-.09,0,.072,.078),ring(0,-.018,0,.047,.052),ring(0,.04,0,.047,.05)],20,3,'human',hexRGB('#24201b'));
   this.foot.add(anatomicalMesh(hoof,.72,'hoof',detail));
   this.group.add(this.mesh);this.group.updateMatrixWorld(true);
   this.mesh.bind(new THREE.Skeleton([this.upper,this.lower]));
   // Conservative pose bounds; no per-frame bounding calculation.
   this.mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.45,0),1.4);
 }
 update(q:HoofSample):void{
   const ik=equineLegIK(q.forward,.99-q.lift,.58,.55,this.index<2?-1:1);
   this.upper.rotation.z=ik.upper;this.lower.rotation.z=ik.lower;
   this.foot.rotation.z=-ik.upper-ik.lower+(q.stance?0:-.17*Math.min(1,q.lift/.1));
 }
 dispose():void{this.mesh.skeleton.dispose();}
}
