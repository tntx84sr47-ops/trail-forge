import * as THREE from 'three';
import {clipHairCap} from '../render/gfx/hero-hairline.mjs';
import {buildHeroHairGroom} from '../render/gfx/hero-hair-groom.ts';

/** ART #890 regional crop reused on the actual authored live head.
 * Source clipping and grooming modules are exact upstream blobs. The existing
 * cap and ribbons remain the fallback. No new head topology or color policy. */
export function installRegionalLiveHair(root:THREE.Group,hair:string,age:number){
 const head=root.getObjectByName('authored-head'),oldCap=root.getObjectByName('authored-scalp-pilot'),oldGroom=root.getObjectByName('hero-short-crop-ribbons');
 if(!(head instanceof THREE.Mesh)||!(oldCap instanceof THREE.Mesh)||!(oldGroom instanceof THREE.Mesh)||Array.isArray(oldCap.material))throw Error('regional hair anchors');
 const g=head.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),idx=g.index;
 if(!p||!n||!uv||!idx)throw Error('regional hair attributes');
 const cut=clipHairCap(Array.from(p.array),Array.from(n.array),Array.from(uv.array),Array.from(idx.array),age);
 if(!cut.indices.length||!cut.positions.every(Number.isFinite))throw Error('empty or invalid regional cap');
 const cap=new THREE.BufferGeometry();
 let groom:THREE.Mesh|undefined,scalp:THREE.Mesh|undefined;
 try{
  cap.setAttribute('position',new THREE.Float32BufferAttribute(cut.positions,3));
  cap.setAttribute('normal',new THREE.Float32BufferAttribute(cut.normals,3));
  cap.setAttribute('uv',new THREE.Float32BufferAttribute(cut.uv,2));
  cap.setAttribute('hairlineDistance',new THREE.Float32BufferAttribute(cut.distance,1));
  cap.setIndex(cut.indices);cap.computeBoundingSphere();
  scalp=new THREE.Mesh(cap,oldCap.material);scalp.name='authored-scalp-regional';
  groom=buildHeroHairGroom(cap,hair,620,true,age);
  if(!groom.geometry.index?.count)throw Error('empty regional groom');
  // Head owner traverses/disposes new geometries and deduplicates shared material.
  root.add(scalp,groom);
  oldCap.visible=false;oldGroom.visible=false;
  return {capTriangles:cut.indices.length/3,groomTriangles:groom.geometry.index.count/3};
 }catch(error){
  scalp?.removeFromParent();groom?.removeFromParent();cap.dispose();
  if(groom){groom.geometry.dispose();for(const m of Array.isArray(groom.material)?groom.material:[groom.material])m.dispose();}
  throw error;
 }
}
