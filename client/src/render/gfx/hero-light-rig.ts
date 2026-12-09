import * as THREE from 'three';
import {resolveLightPreset,sunDirection} from './hero-light-study.mjs';
/** Same lighting on both halves, with a lightweight ground reference.
 * No production renderer, HDRI, environment map or shadow pass changes. */
export function makeHeroLightRig(){
 const scene=new THREE.Scene(),hemisphere=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();
 scene.add(hemisphere,sun,sun.target);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({color:'#797b6e',roughness:.96}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.012;scene.add(ground);
 let active='';
 function setPreset(key:string){
  if(active===key)return;active=key;const p=resolveLightPreset(key);
  scene.background=new THREE.Color(p.background);hemisphere.color.set(p.sky);hemisphere.groundColor.set(p.ground);hemisphere.intensity=p.ambient;
  sun.color.set(p.sun);sun.intensity=p.direct;sun.position.fromArray(sunDirection(p.altitude,p.azimuth)).multiplyScalar(12);
  ground.visible=key!=='studio';(ground.material as THREE.MeshStandardMaterial).color.set(p.ground);
 }
 function centerGround(x:number,z:number){ground.position.x=x;ground.position.z=z;}
 setPreset('studio');
 return {scene,setPreset,centerGround,dispose(){ground.geometry.dispose();ground.material.dispose();ground.removeFromParent();}};
}
