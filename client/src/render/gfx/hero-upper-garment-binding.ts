import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../../../data/art-manifest/hero-outfit-tailoring.json';
import {upperGarmentCut,tailorUpperGarment} from './hero-upper-garment-cut.mjs';
import {weldFaceNormals} from './hero-facial-performance.ts';
import {makeHeroTextiles} from './hero-textiles.ts';
import type {HeroBodyAnchors} from './hero-fullbody-binding.ts';
/** Isolated connected upper shirt. Original body joints and hand sockets are
 * read-only. The segmented shirt remains the comparison control. */
export function mountHeroUpperGarment(body:THREE.Object3D,a:HeroBodyAnchors,color:string,build:number){
 const source=upperGarmentCut(data,tailoring);
 const bySide=(positive:boolean)=>{const l=a.arms.find(r=>(r.upper.position.x>0)===positive);if(!l)throw Error('Missing shirt arm anchor');return [l.upper,l.lower];};
 const sources=[a.torso,...bySide(true),...bySide(false)],pivots=[[0,.92,0],[.3,1.42,0],[.3,1.12,0],[-.3,1.42,0],[-.3,1.12,0]];
 const g=new THREE.BufferGeometry(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),textiles=makeHeroTextiles();
 const cut=tailorUpperGarment(source,build,25);g.setAttribute('position',new THREE.Float32BufferAttribute(cut.positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(cut.uv,2));g.setIndex(cut.indices);
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(cut.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(cut.skinWeights,4));
 const c=new THREE.Color(color),colors=new Float32Array(cut.positions.length);for(let i=0;i<cut.shade.length;i++)colors.set([c.r*cut.shade[i],c.g*cut.shade[i],c.b*cut.shade[i]],i*3);
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();weldFaceNormals(g,cut.sourceIds);g.computeBoundingSphere();
 const mesh=new THREE.SkinnedMesh(g,mat);mesh.name='art12-continuous-upper-shirt';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const b=new THREE.Bone();b.name=data.boneNames[i]!;b.position.fromArray(p);mesh.add(b);return b;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.22,0),1.05);for(const b of bones)b.matrixAutoUpdate=false;
 body.add(mesh);mesh.visible=false;const inv=new THREE.Matrix4();let maps=false,age=25;
 function sync(){if(!mesh.visible)return;body.updateWorldMatrix(true,false);inv.copy(body.matrixWorld).invert();for(let i=0;i<bones.length;i++){sources[i]!.updateWorldMatrix(true,false);bones[i]!.matrix.multiplyMatrices(inv,sources[i]!.matrixWorld);bones[i]!.matrixWorldNeedsUpdate=true;}}
 function setAge(v:number){if(v===age)return;age=v;const p=tailorUpperGarment(source,build,age);(g.getAttribute('position').array as Float32Array).set(p.positions);g.getAttribute('position').needsUpdate=true;g.computeVertexNormals();weldFaceNormals(g,p.sourceIds);}
 return {sync,setAge,setVisible(on:boolean){if(on&&!maps){maps=true;const t=textiles.get('linen','torso');mat.map=t.map;mat.normalMap=t.normalMap;mat.roughnessMap=t.roughnessMap;mat.roughness=1;mat.normalScale.set(.4,.4);mat.needsUpdate=true;}mesh.visible=on;if(on)sync();},metrics(){return {visible:mesh.visible,vertices:cut.positions.length/3,triangles:cut.indices.length/3,bones:bones.length,age};},dispose(){mesh.skeleton.dispose();g.dispose();mat.dispose();textiles.dispose();mesh.removeFromParent();}};
}
