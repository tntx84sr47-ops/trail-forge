import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../../../data/art-manifest/hero-outfit-tailoring.json';
import {makeHeroTailoredFabric} from './hero-tailored-fabric.ts';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
import {weldFaceNormals} from './hero-facial-performance.ts';
import {blendDualQuat,dualQuatPoint,rotateQuat,packRigidDualQuat} from './hero-dual-quat.mjs';
import type {HeroBodyAnchors} from './hero-fullbody-binding.ts';

/** Experimental continuous cloth proxy, not a finished tailored outfit.
 * Original helper geometry and mapped source skin weights; no gameplay changes.
 * Nine independent bones follow existing pivots in hero-body local space. */
export function mountConnectedOutfit(body:THREE.Object3D,a:HeroBodyAnchors,top:string,bottom:string){
 const bySide=(rows:HeroBodyAnchors['arms'],positive:boolean)=>{
  const row=rows.find(r=>(r.upper.position.x>0)===positive);
  if(!row)throw new Error('Missing outfit limb anchor');return [row.upper,row.lower];
 };
 const sources=[a.torso,...bySide(a.arms,true),...bySide(a.arms,false),...bySide(a.legs,true),...bySide(a.legs,false)];
 const pivots=[[0,.92,0],[.3,1.42,0],[.3,1.12,0],[-.3,1.42,0],[-.3,1.12,0],[.1,.9,0],[.1,.5,0],[-.1,.9,0],[-.1,.5,0]];
 const g=new THREE.BufferGeometry();
 const trim=tailoring.trim,baseCount=data.positions.length/3;
 const sourceIds=[...data.sourceIds,...trim.sourceIds],region=[...data.region,...trim.region];
 const oldPositions=[...data.positions,...trim.positions],newPositions=[...tailoring.positions,...trim.positions];
 const newIndices=[...data.indices,...trim.indices.map(i=>i+baseCount)];
 g.setAttribute('position',new THREE.Float32BufferAttribute(oldPositions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute([...data.uv,...trim.uv],2));g.setIndex(data.indices);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([...data.skinIndices,...trim.skinIndices],4));
 g.setAttribute('skinWeight',new THREE.Float32BufferAttribute([...data.skinWeights,...trim.skinWeights],4));
 const p=g.getAttribute('position'),color=new Float32Array(p.count*3),c1=new THREE.Color(top),c2=new THREE.Color(bottom);
 const shades=[...tailoring.shade,...trim.shade];
 function writeColor(tailored:boolean){for(let i=0;i<p.count;i++){const c=(region[i]===1?c1:c2).clone();c.multiplyScalar(tailored?shades[i]!:.92+.08*Math.cos(p.getY(i)*8+p.getZ(i)*4));color.set([c.r,c.g,c.b],i*3);}}
 writeColor(false);
 g.setAttribute('color',new THREE.BufferAttribute(color,3));g.computeVertexNormals();weldFaceNormals(g,sourceIds);g.computeBoundingSphere();
 const mat=actorSurfaceMaterial('linen','near'),originalMaps={map:mat.map,normalMap:mat.normalMap,roughnessMap:mat.roughnessMap};
 let fabric:ReturnType<typeof makeHeroTailoredFabric>|undefined;
 const mesh=new THREE.SkinnedMesh(g,mat);
 mesh.name='hero-connected-outfit-pilot';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const bone=new THREE.Bone();bone.name=data.boneNames[i]!;bone.position.set(p[0]!,p[1]!,p[2]!);mesh.add(bone);return bone;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.6);
 // Bind in canonical local metres, then attach to hero-body. Each current
 // source world transform is expressed in that same body coordinate system.
 for(const bone of bones)bone.matrixAutoUpdate=false;
 body.add(mesh);mesh.normalizeSkinWeights();
 // A/B path: same rest mesh, weights, textures and pivots. CPU DQS is
 // experimental and opt-in, not a claim of a mobile production budget.
 const correctedGeometry=g.clone(),corrected=new THREE.Mesh(correctedGeometry,mat);
 corrected.name='hero-connected-outfit-dqs';corrected.castShadow=true;corrected.receiveShadow=true;
 correctedGeometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.6);
 const restP=g.getAttribute('position'),restN=g.getAttribute('normal');
 const dstP=correctedGeometry.getAttribute('position') as THREE.BufferAttribute,dstN=correctedGeometry.getAttribute('normal') as THREE.BufferAttribute;
 dstP.setUsage(THREE.DynamicDrawUsage);dstN.setUsage(THREE.DynamicDrawUsage);
 const ids=g.getAttribute('skinIndex').array,weights=g.getAttribute('skinWeight').array;
 const packed=new Float64Array(bones.length*8),blend=new Float64Array(8),scratch=new Float64Array(3);
 const skinMatrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),translation=new THREE.Vector3(),scale=new THREE.Vector3();
 let visible=true,correction=false,rigid=true,cpuMs=0,tailored=false;
 body.add(corrected);corrected.visible=false;
 corrected.frustumCulled=false; // experimental motion bounds are not measured yet
 function visibility(){mesh.visible=visible&&(!correction||!rigid);corrected.visible=visible&&correction&&rigid;}
 function updateCorrection(){
  const start=performance.now();rigid=true;
  for(let i=0;i<bones.length;i++){
   skinMatrix.multiplyMatrices(bones[i]!.matrix,mesh.skeleton.boneInverses[i]!);
   skinMatrix.decompose(translation,rotation,scale);
   if(Math.max(Math.abs(scale.x-1),Math.abs(scale.y-1),Math.abs(scale.z-1))>1e-3){rigid=false;break;}
   packRigidDualQuat(packed,i*8,rotation.x,rotation.y,rotation.z,rotation.w,translation.x,translation.y,translation.z);
  }
  if(rigid){for(let i=0;i<restP.count;i++){
   blendDualQuat(blend,packed,ids,weights,i*4);
   dualQuatPoint(scratch,blend,restP.getX(i),restP.getY(i),restP.getZ(i));dstP.setXYZ(i,scratch[0]!,scratch[1]!,scratch[2]!);
   rotateQuat(scratch,blend,restN.getX(i),restN.getY(i),restN.getZ(i));dstN.setXYZ(i,scratch[0]!,scratch[1]!,scratch[2]!);
  }dstP.needsUpdate=true;dstN.needsUpdate=true;}
  cpuMs=performance.now()-start;visibility();
 }
 const inv=new THREE.Matrix4();
 function sync(){body.updateWorldMatrix(true,true);inv.copy(body.matrixWorld).invert();
  for(let i=0;i<bones.length;i++){const bone=bones[i]!,source=sources[i]!;bone.matrix.multiplyMatrices(inv,source.matrixWorld);bone.matrixWorldNeedsUpdate=true;}
  if(correction&&visible)updateCorrection();
 }
 function setTailoring(on:boolean){
  if(tailored===on)return;tailored=on;
  const src=on?newPositions:oldPositions;
  for(let i=0;i<restP.count;i++)restP.setXYZ(i,src[i*3]!,src[i*3+1]!,src[i*3+2]!);
  restP.needsUpdate=true;const index=on?newIndices:data.indices;
  g.setIndex(index);correctedGeometry.setIndex(index);g.computeVertexNormals();weldFaceNormals(g,sourceIds);restN.needsUpdate=true;
  writeColor(on);g.getAttribute('color').needsUpdate=true;
  (correctedGeometry.getAttribute('color').array as Float32Array).set(color);correctedGeometry.getAttribute('color').needsUpdate=true;
  if(on){fabric??=makeHeroTailoredFabric();mat.map=fabric.map;mat.normalMap=fabric.normalMap;mat.roughnessMap=fabric.roughnessMap;mat.normalScale.set(.42,.42);}
  else{mat.map=originalMaps.map;mat.normalMap=originalMaps.normalMap;mat.roughnessMap=originalMaps.roughnessMap;mat.normalScale.set(.65,.65);}
  mat.needsUpdate=true;if(correction&&visible)sync();
 }
 sync();
 return {mesh,sync,setTailoring,setVisible(on:boolean){visible=on;visibility();},
 setCorrection(on:boolean){correction=on;if(on&&visible)sync();visibility();},
 metrics(){return {correction,rigid,tailored,cpuMs:correction&&visible?cpuMs:0};},
 dispose(){mesh.skeleton.dispose();g.dispose();correctedGeometry.dispose();fabric?.dispose();mat.dispose();mesh.removeFromParent();corrected.removeFromParent();}};
}
