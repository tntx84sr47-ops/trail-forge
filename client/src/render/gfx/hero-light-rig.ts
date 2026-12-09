import * as THREE from 'three';
import {resolveLightPreset,sunDirection} from './hero-light-study.mjs';
/** Same lighting on both halves, with a lightweight ground reference.
 * Lab-only directional shadow on clear presets; no HDRI or production renderer changes. */
export function makeHeroLightRig(){
 const scene=new THREE.Scene(),hemisphere=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();
 scene.add(hemisphere,sun,sun.target);
 const direction=new THREE.Vector3();
 sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-2.4;sun.shadow.camera.right=2.4;sun.shadow.camera.top=2.4;sun.shadow.camera.bottom=-2.4;sun.shadow.camera.near=.5;sun.shadow.camera.far=24;sun.shadow.bias=-.00015;sun.shadow.normalBias=.015;sun.shadow.radius=2;
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(14,14),new THREE.MeshStandardMaterial({color:'#797b6e',roughness:.96}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.012;ground.receiveShadow=true;scene.add(ground);
 let active='';
 function setPreset(key:string){
  if(active===key)return;active=key;const p=resolveLightPreset(key);
  scene.background=new THREE.Color(p.background);hemisphere.color.set(p.sky);hemisphere.groundColor.set(p.ground);hemisphere.intensity=p.ambient;
  sun.color.set(p.sun);sun.intensity=p.direct;direction.fromArray(sunDirection(p.altitude,p.azimuth)).multiplyScalar(12);sun.castShadow=key!=='studio'&&key!=='overcast';
  ground.visible=key!=='studio';(ground.material as THREE.MeshStandardMaterial).color.set(p.ground);
 }
 function centerGround(x:number,z:number){ground.position.x=x;ground.position.z=z;sun.target.position.set(x,0,z);sun.position.copy(sun.target.position).add(direction);}
 setPreset('studio');
 return {scene,setPreset,centerGround,setShadowSize(size:number){if(sun.shadow.mapSize.x===size)return;sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size);sun.shadow.needsUpdate=true;},setGroundVisible(on:boolean){ground.visible=on&&active!=='studio';},dispose(){sun.shadow.dispose();ground.geometry.dispose();ground.material.dispose();ground.removeFromParent();}};
}
