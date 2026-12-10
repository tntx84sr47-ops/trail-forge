import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-head.json';
import {heroAgeDeltas} from './hero-age-art.ts';
import eyeTexture from '../../../../data/art-manifest/hero-authored-eye-texture.json';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
import {HeroSkinAtlas,type HeroAtlasStatus} from './hero-skin-atlas.ts';
import {finishHeroSkin} from './hero-skin-finish.ts';
import {createHeroLashes,updateHeroLashes} from './hero-lash-groom.ts';
import {buildHeroHairGroom} from './hero-hair-groom.ts';
import {clipHairCap,hairLODCount} from './hero-hairline.mjs';
import {compactEye,binocularAngles} from './hero-eye-optics.mjs';
import {neckBoundary} from './hero-neck-bridge.mjs';
const openingIndices:number[]|null=neckBoundary(asset.head.positions,asset.head.indices,asset.head.sourceMap);
import {installAuthoredFaceTargets,applyFaceSample,weldFaceNormals,HeroFaceClock,type HeroFaceMode} from './hero-facial-performance.ts';
type MeshData={positions:number[];uv:number[];indices:number[];sourceMap:number[]};
/** CC0 authored MakeHuman topology. Male pilot with interpolated source age shapes;
 * not a scanned age-14 model. Preserve original UVs and weld smooth normals by source vertex. */
// The young-adult target moves the eyes as well as the head. Compute a
// single rigid offset from the *morphed* eye bounds, not from raw mesh data.
// Match the legacy adult eye anchor; head/eye/neck keep a common transform.
function eyeOffset(delta:readonly number[]):[number,number,number]{
 const p=asset.eyes.positions.map((v,i)=>v+(delta[i]??0));
 const mid=(axis:number)=>{let lo=Infinity,hi=-Infinity;for(let i=axis;i<p.length;i+=3){lo=Math.min(lo,p[i]!);hi=Math.max(hi,p[i]!);}return (lo+hi)/2;};
 return [mid(0),mid(1)-.03,mid(2)-.14];
}
function geometry(data:MeshData,delta:number[],offset:readonly number[]):THREE.BufferGeometry{
 const p=data.positions.map((v,i)=>v+(delta[i]??0)-offset[i%3]!);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);g.computeVertexNormals();
 weldFaceNormals(g,data.sourceMap);
 g.computeBoundingSphere();return g;
}
type EyeRig={pivot:THREE.Group;mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshPhysicalMaterial>;center:THREE.Vector3;equator:THREE.Vector3};
const performances=new WeakMap<THREE.Group,{clock:HeroFaceClock;head:THREE.Mesh;eyes:EyeRig[];lashes:THREE.Mesh;atlas:HeroSkinAtlas;optics:boolean;brows:boolean;lower:boolean;sample:import('./hero-facial-performance.ts').FaceSample}>();
export function updateAuthoredHeroFace(root:THREE.Group,dt:number,mode:HeroFaceMode='quiet',speed=0){
 const p=performances.get(root);if(p){const sample=p.clock.update(dt,mode,speed);p.sample=sample;applyFaceSample(p.head,p.eyes.map(e=>e.pivot),sample,p.brows,p.lower);syncEyeOptics(p.eyes,p.optics,sample);updateHeroLashes(p.lashes,sample);}
}
function syncEyeOptics(eyes:EyeRig[],on:boolean,sample:import('./hero-facial-performance.ts').FaceSample){
 const angles=on?binocularAngles(eyes.map(e=>e.equator.toArray()),sample.yaw,sample.pitch,3):null;
 for(let i=0;i<eyes.length;i++){
  const e=eyes[i]!,p=on?e.equator:e.center;
  e.pivot.position.copy(p);e.mesh.position.copy(e.center).sub(p);
  e.pivot.rotation.set(angles?.[i]?.[0]??sample.pitch,angles?.[i]?.[1]??sample.yaw,0,on?'YXZ':'XYZ');
 }
}
export function setHeroEyeOptics(root:THREE.Group,on:boolean){
 const p=performances.get(root);if(!p||p.optics===on)return;
 p.optics=on;
 const materials=new Set(p.eyes.map(e=>e.mesh.material));
 for(const m of materials){m.clearcoat=on?.85:0;m.clearcoatRoughness=.12;m.roughness=on?.36:.25;m.needsUpdate=true;}
 syncEyeOptics(p.eyes,on,p.sample);
}
export function setHeroBrowMotion(root:THREE.Group,on:boolean){
 const p=performances.get(root);if(!p||p.brows===on)return;
 p.brows=on;applyFaceSample(p.head,p.eyes.map(e=>e.pivot),p.sample,on,p.lower);syncEyeOptics(p.eyes,p.optics,p.sample);
}
export function setHeroLowerFace(root:THREE.Group,on:boolean){
 const p=performances.get(root);if(!p||p.lower===on)return;
 p.lower=on;applyFaceSample(p.head,p.eyes.map(e=>e.pivot),p.sample,p.brows,on);syncEyeOptics(p.eyes,p.optics,p.sample);
}
export function blinkAuthoredHero(root:THREE.Group){performances.get(root)?.clock.blink();}
/** Matched comparison on the same rig; only surface finish changes. */
export function setHeroSurfaceFinish(root:THREE.Group,on:boolean){
 performances.get(root)?.atlas.setFinish(on);
 root.userData.hairFinish=on;
 syncHairVisibility(root);
 const lashes=root.getObjectByName('hero-authored-lashes');if(lashes)lashes.visible=on;
}
export type HeroHairLOD='near'|'mid'|'far';
function syncHairVisibility(root:THREE.Group){
 const regional=root.userData.regionalHair===true,finish=root.userData.hairFinish!==false;
 const count=hairLODCount(root.userData.hairLOD??'near');
 for(const [name,active] of [['hero-short-crop-ribbons',!regional],['hero-regional-crop-ribbons',regional]] as const){
  const mesh=root.getObjectByName(name) as THREE.Mesh|undefined;
  if(mesh){mesh.visible=finish&&active&&count>0;mesh.geometry.setDrawRange(0,count*18);}
 }
 const oldCap=root.getObjectByName('authored-scalp-pilot'),nextCap=root.getObjectByName('authored-scalp-regional');
 if(oldCap)oldCap.visible=!regional;if(nextCap)nextCap.visible=regional;
}
export function setHeroRegionalHair(root:THREE.Group,on:boolean){
 root.userData.regionalHair=on;syncHairVisibility(root);
}
export function setHeroHairLOD(root:THREE.Group,lod:HeroHairLOD){
 root.userData.hairLOD=lod;syncHairVisibility(root);
}
export function setHeroAuthoredSkin(root:THREE.Group,on:boolean){performances.get(root)?.atlas.setEnabled(on);}
export function heroAuthoredSkinStatus(root:THREE.Group):HeroAtlasStatus{return performances.get(root)?.atlas.status??'off';}
export function heroAuthoredNeckReference(root:THREE.Group){return performances.get(root)?.atlas.neckReference??null;}
/** Actual morph-aware edge points in torso-local space. */
export function heroAuthoredNeckOpening(root:THREE.Group,torso:THREE.Object3D){
 const p=performances.get(root);if(!p||!openingIndices)return null;
 torso.updateWorldMatrix(true,false);p.head.updateWorldMatrix(true,false);
 const m=new THREE.Matrix4().copy(torso.matrixWorld).invert().multiply(p.head.matrixWorld);
 const v=new THREE.Vector3(),position=p.head.geometry.getAttribute('position');
 const reference=openingIndices.map(i=>[position.getX(i),position.getY(i),position.getZ(i)]);
 const top=openingIndices.map(i=>p.head.getVertexPosition(i,v).applyMatrix4(m).toArray());
 // Evaluate the same relative normal morphs used by the shader, then transform
 // into torso-local normal space (inverse transpose, including age scale).
 const nm=new THREE.Matrix3().getNormalMatrix(m),g=p.head.geometry,n=g.getAttribute('normal');
 const targets=g.morphAttributes.normal??[],weights=p.head.morphTargetInfluences??[];
 const delta=new THREE.Vector3();
 const topNormals=openingIndices.map(i=>{
  v.fromBufferAttribute(n,i);
  for(let j=0;j<targets.length;j++){const w=weights[j]??0;if(w!==0){delta.fromBufferAttribute(targets[j]!,i);if(!g.morphTargetsRelative)delta.sub(new THREE.Vector3().fromBufferAttribute(n,i));v.addScaledVector(delta,w);}}
  return v.applyNormalMatrix(nm).toArray();
 });
 return {reference,top,topNormals,topColors:p.atlas.edgeColors};
}
export function createAuthoredHeroHead(skin:string,hair:string,age=25):THREE.Group{
 const shape=heroAgeDeltas(age),offset=eyeOffset(shape.eyes);
 const root=new THREE.Group();root.name='art-authored-hero-head';
 const g=geometry(asset.head,shape.head,offset),mat=finishHeroSkin(g,skin);
 const head=new THREE.Mesh(g,mat);head.name='authored-head';head.castShadow=true;root.add(head);
 const tex=new THREE.TextureLoader().load('data:image/png;base64,'+eyeTexture.data);
 tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;
 const eyeGeo=geometry(asset.eyes,shape.eyes,offset);
 const eyeMat=new THREE.MeshPhysicalMaterial({map:tex,roughness:.25,clearcoat:0,clearcoatRoughness:.12}),eyes:EyeRig[]=[];
 for(const sign of [-1,1]){
  const data=compactEye(Array.from(eyeGeo.getAttribute('position').array),Array.from(eyeGeo.getAttribute('normal').array),Array.from(eyeGeo.getAttribute('uv').array),Array.from(eyeGeo.index!.array),sign);
  if(!data)continue;
  const eg=new THREE.BufferGeometry();
  eg.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
  eg.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));
  eg.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));eg.setIndex(data.indices);eg.computeBoundingSphere();
  const center=new THREE.Vector3().fromArray(data.center),equator=new THREE.Vector3().fromArray(data.pivot);
  const pivot=new THREE.Group();pivot.position.copy(center);pivot.name='hero-eye-pivot';
  const eye=new THREE.Mesh(eg,eyeMat);eye.name='authored-eye';pivot.add(eye);root.add(pivot);
  eyes.push({pivot,mesh:eye,center,equator});
 }
 eyeGeo.dispose();
 // Hair cap follows the imported skull. No legacy sphere intersecting eyes.
 // This is a short cropped pilot, not an authored strand hairstyle.
 const pos=g.getAttribute('position'),idx=g.index!,hairIdx:number[]=[];
 for(let i=0;i<idx.count;i+=3){const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
   if(ids.every(j=>{const y=pos.getY(j),z=pos.getZ(j);return y>.056+.054*Math.max(0,Math.min(1,(z-.018)/.12));}))hairIdx.push(...ids);
 }
 const cap=g.clone(),cp=cap.getAttribute('position'),cn=cap.getAttribute('normal');
 for(let i=0;i<cp.count;i++)cp.setXYZ(i,cp.getX(i)+cn.getX(i)*.003,cp.getY(i)+cn.getY(i)*.003,cp.getZ(i)+cn.getZ(i)*.003);
 cap.setIndex(hairIdx);cap.computeBoundingSphere();
 const hm=actorSurfaceMaterial('hair','near');hm.vertexColors=false;hm.color.set(hair);
 const scalp=new THREE.Mesh(cap,hm);scalp.name='authored-scalp-pilot';root.add(scalp);
 const groom=buildHeroHairGroom(cap,hair);root.add(groom);
 const cut=clipHairCap(Array.from(pos.array),Array.from(g.getAttribute('normal').array),Array.from(g.getAttribute('uv').array),Array.from(idx.array),age);
 const softCap=new THREE.BufferGeometry();
 softCap.setAttribute('position',new THREE.Float32BufferAttribute(cut.positions,3));
 softCap.setAttribute('normal',new THREE.Float32BufferAttribute(cut.normals,3));
 softCap.setAttribute('uv',new THREE.Float32BufferAttribute(cut.uv,2));
 softCap.setAttribute('hairlineDistance',new THREE.Float32BufferAttribute(cut.distance,1));
 softCap.setIndex(cut.indices);softCap.computeBoundingSphere();
 const softScalp=new THREE.Mesh(softCap,hm);softScalp.name='authored-scalp-regional';softScalp.visible=false;root.add(softScalp);
 const regional=buildHeroHairGroom(softCap,hair,620,true,age);regional.visible=false;root.add(regional);
 installAuthoredFaceTargets(g,asset.head.sourceMap);head.updateMorphTargets();
 const lashes=createHeroLashes(age,offset,hair);root.add(lashes);
 performances.set(root,{clock:new HeroFaceClock(),head,eyes,lashes,atlas:new HeroSkinAtlas(mat),optics:false,brows:false,lower:false,sample:{leftBlink:0,rightBlink:0,jaw:0,yaw:0,pitch:0}});
 return root;
}
/** Each head owns its eye and optional atlas texture; shared microdetail maps survive. */
export function disposeAuthoredHeroHead(root:THREE.Group):void{
 performances.get(root)?.atlas.dispose();
 const materials=new Set<THREE.Material>();const textures=new Set<THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=o.material as THREE.MeshStandardMaterial;materials.add(m);if(o.name==='authored-eye'&&m.map)textures.add(m.map);}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();performances.delete(root);root.removeFromParent();
}
