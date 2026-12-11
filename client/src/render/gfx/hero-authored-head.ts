import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-head.json';
import {heroAgeDeltas} from './hero-age-art.ts';
import eyeTexture from '../../../../data/art-manifest/hero-authored-eye-texture.json';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
import {finishHeroSkin} from './hero-skin-finish.ts';
import {buildHeroHairGroom} from './hero-hair-groom.ts';
import {compactEye,binocularAngles} from './hero-eye-optics.mjs';
import {createHeroLashes,updateHeroLashes} from './hero-lash-groom.ts';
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
type EyeOptics={pivots:THREE.Group[];lashes:THREE.Mesh;triangles:number;vertices:number;frames:number;targetError:number};
const performances=new WeakMap<THREE.Group,{clock:HeroFaceClock;head:THREE.Mesh;eyes:THREE.Mesh[];optics?:EyeOptics}>();
export function updateAuthoredHeroFace(root:THREE.Group,dt:number,mode:HeroFaceMode='quiet',speed=0){
 const p=performances.get(root);if(!p)return;
 const sample=p.clock.update(dt,mode,speed);
 if(!p.optics){applyFaceSample(p.head,p.eyes,sample);return;}
 const o=p.optics;
 applyFaceSample(p.head,o.pivots,sample);
 const angles=binocularAngles(o.pivots.map(e=>e.position.toArray()),sample.yaw,sample.pitch,3);
 if(angles){
  for(let i=0;i<o.pivots.length;i++)o.pivots[i]!.rotation.set(angles[i]![0]!,angles[i]![1]!,0,'YXZ');
  // Compare the two evaluated gaze rays at the common target's forward depth.
  const a=o.pivots[0]!,b=o.pivots[1]!,z=(a.position.z+b.position.z)/2+3*Math.cos(Math.max(-.14,Math.min(.14,sample.yaw)))*Math.cos(Math.max(-.065,Math.min(.065,sample.pitch)));
  const ray=(e:THREE.Group)=>{const d=new THREE.Vector3(0,0,1).applyQuaternion(e.quaternion);return e.position.clone().addScaledVector(d,(z-e.position.z)/d.z);};
  o.targetError=ray(a).distanceTo(ray(b));o.frames++;
 }
 updateHeroLashes(o.lashes,sample);
}
export function heroLiveEyeMetrics(root:THREE.Group){const o=performances.get(root)?.optics;return o?{triangles:o.triangles,vertices:o.vertices,frames:o.frames,targetError:o.targetError,lashTriangles:(o.lashes.geometry.index?.count??0)/3}:null;}
export function blinkAuthoredHero(root:THREE.Group){performances.get(root)?.clock.blink();}
/** Matched comparison on the same rig; only surface finish changes. */
export function setHeroSurfaceFinish(root:THREE.Group,on:boolean){
 const head=performances.get(root)?.head;if(head){const m=head.material as THREE.MeshStandardMaterial;m.vertexColors=on;m.normalScale.set(on?.22:.48,on?.22:.48);m.roughness=on?.86:1;m.needsUpdate=true;}
 const hair=root.getObjectByName('hero-short-crop-ribbons');if(hair)hair.visible=on;
}
export function createAuthoredHeroHead(skin:string,hair:string,age=25,eyeOptics=false):THREE.Group{
 const shape=heroAgeDeltas(age),offset=eyeOffset(shape.eyes);
 const root=new THREE.Group();root.name='art-authored-hero-head';
 const g=geometry(asset.head,shape.head,offset),mat=finishHeroSkin(g,skin);
 const head=new THREE.Mesh(g,mat);head.name='authored-head';head.castShadow=true;root.add(head);
 const tex=new THREE.TextureLoader().load('data:image/png;base64,'+eyeTexture.data);
 tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;
 const eyeGeo=geometry(asset.eyes,shape.eyes,offset),ep=eyeGeo.getAttribute('position'),ei=eyeGeo.index!;
 const eyeMat=eyeOptics?new THREE.MeshPhysicalMaterial({map:tex,roughness:.36,clearcoat:.85,clearcoatRoughness:.12}):new THREE.MeshStandardMaterial({map:tex,roughness:.25}),eyes:THREE.Mesh[]=[];
 const pivots:THREE.Group[]=[];let vertices=0,triangles=0;
 if(eyeOptics){
  for(const sign of [-1,1]){
   const d=compactEye(Array.from(ep.array),Array.from(eyeGeo.getAttribute('normal').array),Array.from(eyeGeo.getAttribute('uv').array),Array.from(ei.array),sign);
   if(!d)throw Error('authored eye topology');
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(d.positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(d.normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(d.uv,2));g.setIndex(d.indices);g.computeBoundingSphere();
   const pivot=new THREE.Group();pivot.name='hero-live-eye-pivot';pivot.position.fromArray(d.pivot);
   const eye=new THREE.Mesh(g,eyeMat);eye.name='authored-eye';eye.position.fromArray(d.center).sub(pivot.position);pivot.add(eye);root.add(pivot);eyes.push(eye);pivots.push(pivot);vertices+=d.positions.length/3;triangles+=d.indices.length/3;
  }
 }else for(const sign of [-1,1]){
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
 installAuthoredFaceTargets(g,asset.head.sourceMap);head.updateMorphTargets();
 let optics:EyeOptics|undefined;
 if(eyeOptics){
  const lashes=createHeroLashes(age,offset,hair);root.add(lashes);optics={pivots,lashes,triangles,vertices,frames:0,targetError:0};
 }
 performances.set(root,{clock:new HeroFaceClock(),head,eyes,optics});
 return root;
}
/** Each head owns only its eye texture; shared microdetail maps survive. */
export function disposeAuthoredHeroHead(root:THREE.Group):void{
 const materials=new Set<THREE.Material>();const textures=new Set<THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=o.material as THREE.MeshStandardMaterial;materials.add(m);if(o.name==='authored-eye'&&m.map)textures.add(m.map);}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();performances.delete(root);root.removeFromParent();
}
