import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../../../data/art-manifest/hero-outfit-tailoring.json';
import {trouserCut} from './hero-trouser-cut.mjs';
import {weldFaceNormals} from './hero-facial-performance.ts';
import {makeHeroTextiles} from './hero-textiles.ts';
import type {HeroBodyAnchors} from './hero-fullbody-binding.ts';
/** Continuous lower-body pilot, isolated from the existing connected outfit.
 * Core and leg bone matrices follow the exact owner transforms. */
export function mountHeroTrousers(body:THREE.Object3D,a:HeroBodyAnchors,color:string,build:number){
 const cut=trouserCut(data,tailoring,build);if(!cut)throw Error('Invalid connected trouser topology');
 const rows=[true,false].map(pos=>{const l=a.legs.find(r=>(r.upper.position.x>0)===pos);if(!l)throw Error('Missing trouser leg anchor');return l;});
 const sources=[a.torso,rows[0]!.upper,rows[0]!.lower,rows[1]!.upper,rows[1]!.lower],pivots=[[0,.92,0],[.1,.9,0],[.1,.5,0],[-.1,.9,0],[-.1,.5,0]];
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(cut.positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(cut.uv,2));g.setIndex(cut.indices);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(cut.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(cut.skinWeights,4));
 const colors=new Float32Array(cut.positions.length),c=new THREE.Color(color);for(let i=0;i<cut.shade.length;i++)colors.set([c.r*cut.shade[i],c.g*cut.shade[i],c.b*cut.shade[i]],i*3);
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();weldFaceNormals(g,cut.sourceIds);g.computeBoundingSphere();
 const textiles=makeHeroTextiles(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
 const mesh=new THREE.SkinnedMesh(g,mat);mesh.name='art-hero-continuous-trousers';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const b=new THREE.Bone();b.name='trousers-'+i;b.position.fromArray(p);mesh.add(b);return b;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.52,0),1.2);for(const b of bones)b.matrixAutoUpdate=false;
 body.add(mesh);mesh.visible=false;const inv=new THREE.Matrix4();let maps=false;
 function sync(){if(!mesh.visible)return;body.updateWorldMatrix(true,true);inv.copy(body.matrixWorld).invert();for(let i=0;i<bones.length;i++){bones[i]!.matrix.multiplyMatrices(inv,sources[i]!.matrixWorld);bones[i]!.matrixWorldNeedsUpdate=true;}}
 return {setVisible(on:boolean){if(on&&!maps){maps=true;const t=textiles.get('twill','leg');mat.map=t.map;mat.normalMap=t.normalMap;mat.roughnessMap=t.roughnessMap;mat.roughness=1;mat.normalScale.set(.4,.4);mat.needsUpdate=true;}mesh.visible=on;if(on)sync();},sync,
 metrics(){return {vertices:cut.positions.length/3,triangles:cut.indices.length/3,waist:cut.waist.length,visible:mesh.visible};},
 dispose(){mesh.skeleton.dispose();g.dispose();mat.dispose();textiles.dispose();mesh.removeFromParent();}};
}
