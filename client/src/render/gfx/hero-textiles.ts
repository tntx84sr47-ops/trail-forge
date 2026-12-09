import * as THREE from 'three';
import {fabricMaps,fabricRepeat} from './hero-fabric-study.mjs';
/** Hero lab owns two textile sets; shared by visible and hidden comparison variants. */
export function makeHeroTextiles(){
 const pixels=new Map<string,ReturnType<typeof fabricMaps>>();
 const sets=new Map<string,{map:THREE.DataTexture;normalMap:THREE.DataTexture;roughnessMap:THREE.DataTexture}>();
 function get(kind:'linen'|'twill',part:'torso'|'arm'|'leg'|'pelvis'){
  const key=kind+':'+part,old=sets.get(key);if(old)return old;
  const dimensions={torso:[1.15,.62],arm:[.39,.65],leg:[.53,.85],pelvis:[1.08,.27]}[part]!;
  const [u,v]=fabricRepeat(dimensions[0]!,dimensions[1]!);
  let s=pixels.get(kind);if(!s){s=fabricMaps(kind);pixels.set(kind,s);}
  const tex=(data:Uint8Array,color:boolean)=>{
   const t=new THREE.DataTexture(data,s.size,s.size,THREE.RGBAFormat);
   t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
   t.repeat.set(u,v);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
  };
  const result={map:tex(s.albedo,true),normalMap:tex(s.normal,false),roughnessMap:tex(s.roughness,false)};sets.set(key,result);return result;
 }
 return {get,dispose(){for(const s of sets.values()){s.map.dispose();s.normalMap.dispose();s.roughnessMap.dispose();}sets.clear();pixels.clear();}};
}
