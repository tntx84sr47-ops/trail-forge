import * as THREE from 'three';
import {mountHeroUpperGarment} from '../src/render/gfx/hero-upper-garment-binding.ts';
const scene=new THREE.Scene();scene.background=new THREE.Color('#34383d');
const body=new THREE.Group();scene.add(body);
const torso=new THREE.Group();torso.position.y=.92;body.add(torso);
const arms=[1,-1].map(side=>{const upper=new THREE.Group(),lower=new THREE.Group();upper.position.set(side*.3,.5,0);lower.position.y=-.3;torso.add(upper);upper.add(lower);return {upper,lower,oldUpper:[],oldLower:[]};});
const shirt=mountHeroUpperGarment(body,{torso,oldTorso:[],arms,legs:[]},'#315d86',.5);
shirt.setFinish(true);shirt.setCuffs(true);shirt.setVisible(true);shirt.sync();
const mesh=body.getObjectByName('art12-continuous-upper-shirt') as THREE.SkinnedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
const mat=mesh.material,normal=mat.normalMap,rough=mat.roughnessMap,map=mat.map;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,640);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(34,1.5,.05,20);
const hemi=new THREE.HemisphereLight('#f1f4ff','#77716a',1.0),key=new THREE.DirectionalLight('#ffffff',2.4),fill=new THREE.DirectionalLight('#e7edff',.45);
key.position.set(2,4,3);fill.position.set(-3,2,-2);scene.add(hemi,key,fill);
const unlit=new THREE.MeshBasicMaterial({vertexColors:true,map});
function sample(mode:string,angle:number,light:string){
 mesh.material=mat;
 mat.normalMap=normal;mat.roughnessMap=rough;mat.map=map;mat.roughness=1;mat.normalScale.set(.4,.4);
 if(mode==='no-normal'){mat.normalMap=null;}
 if(mode==='constant-roughness'){mat.roughnessMap=null;mat.roughness=.92;}
 if(mode==='matte'){mat.roughnessMap=null;mat.roughness=1;mat.normalScale.set(.16,.16);}
 if(mode==='flat-color'){mat.map=null;mat.normalMap=null;mat.roughnessMap=null;mat.roughness=1;}
 if(mode==='unlit'){mesh.material=unlit as unknown as THREE.MeshStandardMaterial;}
 mat.needsUpdate=true;
 if(light==='soft'){key.intensity=.85;fill.intensity=.75;hemi.intensity=1.45;}else{key.intensity=2.4;fill.intensity=.45;hemi.intensity=1;}
 const at=new THREE.Vector3(0,1.20,0);camera.position.set(Math.sin(angle)*2.15,1.34,Math.cos(angle)*2.15);camera.lookAt(at);
 renderer.render(scene,camera);
 const gl=renderer.getContext(),pixels=new Uint8Array(960*640*4);gl.readPixels(0,0,960,640,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 // Count foreground blue pixels, avoiding the neutral background. Diagnostic
 // image brightness only, not a material physical reflectance measurement.
 const luma:number[]=[];for(let i=0;i<pixels.length;i+=4){const r=pixels[i]!,g=pixels[i+1]!,b=pixels[i+2]!;if(b>r+10&&b>g+3)luma.push(.2126*r+.7152*g+.0722*b);}
 luma.sort((a,b)=>a-b);const quantile=(p:number)=>luma[Math.min(luma.length-1,Math.floor(luma.length*p))]??0;
 return {mode,angle,light,geometry:shirt.metrics(),material:{roughness:mat.roughness,normalScale:mat.normalScale.toArray(),map:!!mat.map,normal:!!mat.normalMap,roughMap:!!mat.roughnessMap},pixels:luma.length,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
}
(window as unknown as {__textileProof:unknown}).__textileProof={sample};
sample('original',0,'key');
