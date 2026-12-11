import * as THREE from 'three';
import {marine19Oak} from '../../../../data/art-manifest/marine19-oak.mjs';
import {marine20Iron} from '../../../../data/art-manifest/marine20-iron.mjs';
import {marine19Decode} from '../../../../data/art-manifest/marine19-mapping.mjs';
import {marine20Index,marine20WetShader} from '../../../../data/art-manifest/marine20-surface.mjs';
export function marine20Geometry(mesh){
 const m=marine20Index(mesh),g=new THREE.BufferGeometry();
 for(const [key,arr,w] of [['position',m.positions,3],['normal',m.normals,3],['color',m.colors,3],['uv',m.uv,2],['tangent',m.tangents,4],['marineWet',m.wet,1]])g.setAttribute(key,new THREE.BufferAttribute(arr,w));
 g.setIndex(new THREE.BufferAttribute(m.indices,1));for(const q of m.groups)g.addGroup(q.start,q.count,q.materialIndex);g.computeBoundingSphere();return g;
}
export function marine20Materials({wetness=1}={}){
 if(!Number.isFinite(wetness)||wetness<0||wetness>1)throw Error('wetness');
 const textures=[],materials=[],strength={value:wetness};
 function texture(pack,key,srgb,name){
 const t=new THREE.DataTexture(marine19Decode(pack[key]),pack.size,pack.size,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.flipY=false;t.needsUpdate=true;t.name='marine20-'+name+'-'+key;textures.push(t);return t;
 }
 function surface(pack,name,metal){
 const map=texture(pack,'albedo',true,name),normalMap=texture(pack,'normal',false,name),orm=texture(pack,'orm',false,name);
 const m=new THREE.MeshStandardMaterial({vertexColors:true,map,normalMap,roughnessMap:orm,roughness:1,metalness:metal?1:0,metalnessMap:metal?orm:null});materials.push(m);m.name='marine20-'+name;
 if(!metal){m.onBeforeCompile=shader=>{const s=marine20WetShader(shader.vertexShader,shader.fragmentShader);shader.vertexShader=s.vertex;shader.fragmentShader=s.fragment;shader.uniforms.marineWetStrength=strength;};m.customProgramCacheKey=()=>'marine20-wet-v1';}
 return m;
 }
 try{surface(marine19Oak,'oak',false);surface(marine20Iron,'iron',true);let disposed=false;
 return {material:materials,textures,setWetness(v){if(!Number.isFinite(v)||v<0||v>1)throw Error('wetness');strength.value=v;},dispose(){if(disposed)return;disposed=true;for(const m of materials)m.dispose();for(const t of textures)t.dispose();}};
 }catch(e){for(const m of materials)m.dispose();for(const t of textures)t.dispose();throw e;}
}
