import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
import {weldFaceNormals} from './hero-facial-performance.ts';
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
 g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(data.skinIndices,4));
 g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(data.skinWeights,4));
 const p=g.getAttribute('position'),color=new Float32Array(p.count*3),c1=new THREE.Color(top),c2=new THREE.Color(bottom);
 for(let i=0;i<p.count;i++){const c=(data.region[i]===1?c1:c2).clone();c.multiplyScalar(.92+.08*Math.cos(p.getY(i)*8+p.getZ(i)*4));color.set([c.r,c.g,c.b],i*3);}
 g.setAttribute('color',new THREE.BufferAttribute(color,3));g.computeVertexNormals();weldFaceNormals(g,data.sourceIds);g.computeBoundingSphere();
 const mat=actorSurfaceMaterial('linen','near');const mesh=new THREE.SkinnedMesh(g,mat);
 mesh.name='hero-connected-outfit-pilot';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const bone=new THREE.Bone();bone.name=data.boneNames[i]!;bone.position.set(p[0]!,p[1]!,p[2]!);mesh.add(bone);return bone;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.6);
 // Bind in canonical local metres, then attach to hero-body. Each current
 // source world transform is expressed in that same body coordinate system.
 for(const bone of bones)bone.matrixAutoUpdate=false;
 body.add(mesh);mesh.normalizeSkinWeights();
 const inv=new THREE.Matrix4();
 function sync(){body.updateWorldMatrix(true,true);inv.copy(body.matrixWorld).invert();
  for(let i=0;i<bones.length;i++){const bone=bones[i]!,source=sources[i]!;bone.matrix.multiplyMatrices(inv,source.matrixWorld);bone.matrixWorldNeedsUpdate=true;}
 }
 sync();
 return {mesh,sync,setVisible(on:boolean){mesh.visible=on;},dispose(){mesh.skeleton.dispose();g.dispose();mat.dispose();mesh.removeFromParent();}};
}
