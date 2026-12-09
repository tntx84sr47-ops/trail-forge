import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../../../data/art-manifest/hero-outfit-tailoring.json';
import {trouserCut} from './hero-trouser-cut.mjs';
import {trouserAgePoint} from './hero-trouser-age.mjs';
import {connectedCuffFit} from './hero-cuff-fit.mjs';
import {blendDualQuat,dualQuatPoint,rotateQuat,packRigidDualQuat} from './hero-dual-quat.mjs';
import {weldFaceNormals} from './hero-facial-performance.ts';
import {makeHeroTextiles} from './hero-textiles.ts';
import type {HeroBodyAnchors} from './hero-fullbody-binding.ts';
/** Continuous lower-body pilot, isolated from the existing connected outfit.
 * Core and leg bone matrices follow the exact owner transforms. */
export function mountHeroTrousers(body:THREE.Object3D,a:HeroBodyAnchors,color:string,build:number){
 const sourceCut=trouserCut(data,tailoring,build);if(!sourceCut)throw Error('Invalid connected trouser topology');
 const rows=[true,false].map(pos=>{const l=a.legs.find(r=>(r.upper.position.x>0)===pos);if(!l)throw Error('Missing trouser leg anchor');return l;});
 const sources=[a.torso,rows[0]!.upper,rows[0]!.lower,rows[1]!.upper,rows[1]!.lower],pivots=[[0,.92,0],[.1,.9,0],[.1,.5,0],[-.1,.9,0],[-.1,.5,0]];
 const feet=rows.map(r=>a.feet?.find(f=>f.pivot.parent===r.lower)?.pivot),ankleFit=!!feet[0]&&!!feet[1];
 if(ankleFit){sources.push(feet[0]!,feet[1]!);pivots.push([.1,.1,0],[-.1,.1,0]);}
 const cut=ankleFit?connectedCuffFit(sourceCut):sourceCut;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(cut.positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(cut.uv,2));g.setIndex(cut.indices);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(cut.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(cut.skinWeights,4));
 const colors=new Float32Array(cut.positions.length),c=new THREE.Color(color);for(let i=0;i<cut.shade.length;i++)colors.set([c.r*cut.shade[i],c.g*cut.shade[i],c.b*cut.shade[i]],i*3);
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();weldFaceNormals(g,cut.sourceIds);g.computeBoundingSphere();
 const textiles=makeHeroTextiles(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
 const mesh=new THREE.SkinnedMesh(g,mat);mesh.name='art-hero-continuous-trousers';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const b=new THREE.Bone();b.name='trousers-'+i;b.position.fromArray(p);mesh.add(b);return b;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.52,0),1.2);for(const b of bones)b.matrixAutoUpdate=false;
 body.add(mesh);mesh.visible=false;const inv=new THREE.Matrix4();let maps=false,visible=false,correction=false,rigid=true,age=25,shapeRevision=0,cpuMs=0,lastKey='',updates=0;
 const restP=g.getAttribute('position'),restN=g.getAttribute('normal'),original=Float32Array.from(restP.array),originalN=Float32Array.from(restN.array);
 let corrected:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|null=null;
 const packed=new Float64Array(bones.length*8),blend=new Float64Array(8),scratch=new Float64Array(3),matrix=new THREE.Matrix4(),recomposed=new THREE.Matrix4(),q=new THREE.Quaternion(),translation=new THREE.Vector3(),scale=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
 function ensureCorrected(){if(!corrected){corrected=new THREE.Mesh(g.clone(),mat);corrected.name='art-hero-trousers-dqs';corrected.castShadow=true;corrected.receiveShadow=true;corrected.frustumCulled=false;(corrected.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);(corrected.geometry.getAttribute('normal') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);body.add(corrected);}return corrected;}
 function visibility(){mesh.visible=visible&&(!correction||!rigid);if(corrected)corrected.visible=visible&&correction&&rigid;}
 function sync(){
  if(!visible)return;
  body.updateWorldMatrix(true,false);inv.copy(body.matrixWorld).invert();
  for(let i=0;i<bones.length;i++){sources[i]!.updateWorldMatrix(true,false);bones[i]!.matrix.multiplyMatrices(inv,sources[i]!.matrixWorld);bones[i]!.matrixWorldNeedsUpdate=true;}
  if(!correction){cpuMs=0;visibility();return;}
  const key=shapeRevision+':'+bones.map(b=>b.matrix.elements.map(v=>v.toFixed(7)).join(',')).join(';');if(key===lastKey){visibility();return;}lastKey=key;const start=performance.now();rigid=true;
  for(let i=0;i<bones.length;i++){matrix.multiplyMatrices(bones[i]!.matrix,mesh.skeleton.boneInverses[i]!);matrix.decompose(translation,q,scale);recomposed.compose(translation,q,one);if(matrix.elements.some((v,k)=>Math.abs(v-recomposed.elements[k]!)>1e-3)){rigid=false;break;}packRigidDualQuat(packed,i*8,q.x,q.y,q.z,q.w,translation.x,translation.y,translation.z);}
  if(rigid){const dst=ensureCorrected().geometry,p=dst.getAttribute('position'),n=dst.getAttribute('normal');
   for(let i=0;i<restP.count;i++){blendDualQuat(blend,packed,cut.skinIndices,cut.skinWeights,i*4);dualQuatPoint(scratch,blend,restP.getX(i),restP.getY(i),restP.getZ(i));p.setXYZ(i,scratch[0]!,scratch[1]!,scratch[2]!);rotateQuat(scratch,blend,restN.getX(i),restN.getY(i),restN.getZ(i));n.setXYZ(i,scratch[0]!,scratch[1]!,scratch[2]!);}p.needsUpdate=n.needsUpdate=true;updates++;
  }
  cpuMs=performance.now()-start;visibility();
 }
 function setAge(value:number){if(value===age)return;age=value;shapeRevision++;for(let i=0;i<restP.count;i++){const p=trouserAgePoint(age,original[i*3]!,original[i*3+1]!,original[i*3+2]!);restP.setXYZ(i,p[0]!,p[1]!,p[2]!);}restP.needsUpdate=true;if(age===25){(restN.array as Float32Array).set(originalN);restN.needsUpdate=true;}else{g.computeVertexNormals();weldFaceNormals(g,cut.sourceIds);}lastKey='';sync();}
 return {setVisible(on:boolean){if(on&&!maps){maps=true;const t=textiles.get('twill','leg');mat.map=t.map;mat.normalMap=t.normalMap;mat.roughnessMap=t.roughnessMap;mat.roughness=1;mat.normalScale.set(.4,.4);mat.needsUpdate=true;}visible=on;visibility();if(on)sync();},sync,setAge,
 setCorrection(on:boolean){if(correction===on)return;correction=on;lastKey='';if(on&&visible)sync();visibility();},
 metrics(){return {vertices:cut.positions.length/3,triangles:cut.indices.length/3,waist:cut.waist.length,visible};},
 deformationMetrics(){return {correction,rigid,allocated:!!corrected,updates,cpuMs:correction&&visible?cpuMs:0,ankleFit,bones:bones.length};},
 dispose(){mesh.skeleton.dispose();g.dispose();corrected?.geometry.dispose();corrected?.removeFromParent();mat.dispose();textiles.dispose();mesh.removeFromParent();}};
}
