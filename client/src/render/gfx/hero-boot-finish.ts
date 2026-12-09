import * as THREE from 'three';
import {leatherMaps,bootShaftAge} from './hero-leather-study.mjs';
import {splitAngularUVSeam} from './actor-surface-material.ts';
/** One texture triplet per hero, shared by both boots. */
export function makeHeroBootFinish(meshes:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]){
 const rows=meshes.map(mesh=>{splitAngularUVSeam(mesh.geometry);return {mesh,rest:Float32Array.from(mesh.geometry.getAttribute('position').array),roughness:mesh.material.roughness};});
 let maps:{map:THREE.DataTexture;normalMap:THREE.DataTexture;roughnessMap:THREE.DataTexture}|null=null,enabled=false,age=25;
 function ensure(){if(!maps){const s=leatherMaps(),tex=(data:Uint8Array,color:boolean)=>{const t=new THREE.DataTexture(data,s.size,s.size,THREE.RGBAFormat);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,4);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;};maps={map:tex(s.albedo,true),normalMap:tex(s.normal,false),roughnessMap:tex(s.roughness,false)};}return maps;}
 return {setDetail(on:boolean){if(enabled===on)return;enabled=on;const t=on?ensure():null;for(const {mesh,roughness} of rows){const m=mesh.material;m.map=t?.map??null;m.normalMap=t?.normalMap??null;m.roughnessMap=t?.roughnessMap??null;m.normalScale.set(.32,.32);m.roughness=on?1:roughness;m.needsUpdate=true;}},
 setAge(a:number){if(age===a)return;age=a;for(const {mesh,rest} of rows){const g=mesh.geometry,p=g.getAttribute('position');for(let i=0;i<p.count;i++){const y=rest[i*3+1]!,w=bootShaftAge(a,y);p.setXYZ(i,rest[i*3]!*w,y,rest[i*3+2]!);}p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();}},
 dispose(){maps?.map.dispose();maps?.normalMap.dispose();maps?.roughnessMap.dispose();maps=null;}};
}
