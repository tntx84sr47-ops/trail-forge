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
const performances=new WeakMap<THREE.Group,{clock:HeroFaceClock;head:THREE.Mesh;eyes:THREE.Mesh[];lashes:THREE.Mesh;atlas:HeroSkinAtlas}>();
export function updateAuthoredHeroFace(root:THREE.Group,dt:number,mode:HeroFaceMode='quiet',speed=0){
 const p=performances.get(root);if(p){const sample=p.clock.update(dt,mode,speed);applyFaceSample(p.head,p.eyes,sample);updateHeroLashes(p.lashes,sample);}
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
export function createAuthoredHeroHead(skin:string,hair:string,age=25):THREE.Group{
 const shape=heroAgeDeltas(age),offset=eyeOffset(shape.eyes);
 const root=new THREE.Group();root.name='art-authored-hero-head';
 const g=geometry(asset.head,shape.head,offset),mat=finishHeroSkin(g,skin);
 const head=new THREE.Mesh(g,mat);head.name='authored-head';head.castShadow=true;root.add(head);
 const tex=new THREE.TextureLoader().load('data:image/png;base64,'+eyeTexture.data);
 tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;
 const eyeGeo=geometry(asset.eyes,shape.eyes,offset),ep=eyeGeo.getAttribute('position'),ei=eyeGeo.index!;
 const eyeMat=new THREE.MeshStandardMaterial({map:tex,roughness:.25}),eyes:THREE.Mesh[]=[];
 for(const sign of [-1,1]){
  const ids:number[]=[],center=new THREE.Vector3(),box=new THREE.Box3();
  for(let i=0;i<ei.count;i+=3){const tri=[ei.getX(i),ei.getX(i+1),ei.getX(i+2)];
   if(!tri.every(j=>ep.getX(j)*sign>0))continue;
   ids.push(...tri);for(const j of tri)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(ep,j));}
  if(!ids.length)continue;
  box.getCenter(center);
  const eg=eyeGeo.clone();eg.setIndex(ids);eg.translate(-center.x,-center.y,-center.z);eg.computeBoundingSphere();
  const eye=new THREE.Mesh(eg,eyeMat);eye.position.copy(center);eye.name='authored-eye';root.add(eye);eyes.push(eye);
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
 performances.set(root,{clock:new HeroFaceClock(),head,eyes,lashes,atlas:new HeroSkinAtlas(mat)});
 return root;
}
/** Each head owns its eye and optional atlas texture; shared microdetail maps survive. */
export function disposeAuthoredHeroHead(root:THREE.Group):void{
 performances.get(root)?.atlas.dispose();
 const materials=new Set<THREE.Material>();const textures=new Set<THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=o.material as THREE.MeshStandardMaterial;materials.add(m);if(o.name==='authored-eye'&&m.map)textures.add(m.map);}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();performances.delete(root);root.removeFromParent();
}
