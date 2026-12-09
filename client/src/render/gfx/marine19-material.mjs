import * as THREE from 'three';
import {marine19Oak} from '../../../../data/art-manifest/marine19-oak.mjs';
import {marine19Decode,marine19Index} from '../../../../data/art-manifest/marine19-mapping.mjs';
export function marine19Geometry(mesh){
 const m=marine19Index(mesh),g=new THREE.BufferGeometry();
 for(const [name,data,width] of [['position',m.positions,3],['normal',m.normals,3],['color',m.colors,3],['uv',m.uv,2],['tangent',m.tangents,4]])g.setAttribute(name,new THREE.BufferAttribute(data,width));
 g.setIndex(new THREE.BufferAttribute(m.indices,1));g.computeBoundingSphere();return g;
}
// One shared texture set per view; textures owned and disposed by that view.
// No aoMap: source ORM red channel is unused, avoiding secondary UV requirement.
export function marine19Material(){
 const textures=[];
 function texture(key,srgb){
  const t=new THREE.DataTexture(marine19Decode(marine19Oak[key]),marine19Oak.size,marine19Oak.size,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.flipY=false;t.needsUpdate=true;t.name='marine19-oak-'+key;textures.push(t);return t;
 }
 try{
  const map=texture('albedo',true),normalMap=texture('normal',false),roughnessMap=texture('orm',false);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,map,normalMap,roughnessMap,roughness:1,metalness:0,normalScale:new THREE.Vector2(1,1)});material.name='marine19-shared-oak';
  let disposed=false;return {material,textures,dispose(){if(disposed)return;disposed=true;material.dispose();for(const t of textures)t.dispose();}};
 }catch(e){for(const t of textures)t.dispose();throw e;}
}
