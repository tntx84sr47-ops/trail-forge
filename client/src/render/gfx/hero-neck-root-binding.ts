import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-head.json';
import {neckBoundary} from './hero-neck-bridge.mjs';
import {neckRootFit} from './hero-neck-root-fit.mjs';
import {weldFaceNormals} from './hero-facial-performance.ts';
type Fit={base:Float32Array;normals:Float32Array;candidate:Float32Array;candidateNormals:Float32Array;metrics:{changed:number;maxMove:number;originalWidth:number;width:number};on:boolean};
const cache=new WeakMap<THREE.BufferGeometry,Fit>();
const opening=neckBoundary(asset.head.positions,asset.head.indices,asset.head.sourceMap);
export function setNeckRootFit(root:THREE.Group,on:boolean){
 const head=root.getObjectByName('authored-head') as THREE.Mesh|undefined;
 if(!head||!opening)return null;
 const g=head.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');let f=cache.get(g);
 if(!f&&on){
  const base=Float32Array.from(p.array),normals=Float32Array.from(n.array),r=neckRootFit(Array.from(base),Array.from(g.index!.array),asset.head.sourceMap,opening);
  const candidate=Float32Array.from(r.positions),tmp=new THREE.BufferGeometry();tmp.setIndex(g.index!.clone());tmp.setAttribute('position',new THREE.BufferAttribute(candidate,3));tmp.computeVertexNormals();weldFaceNormals(tmp,asset.head.sourceMap);
  const candidateNormals=Float32Array.from(tmp.getAttribute('normal').array);tmp.dispose();
  f={base,normals,candidate,candidateNormals,metrics:{changed:r.changed,maxMove:r.maxMove,originalWidth:r.originalWidth,width:r.width},on:false};cache.set(g,f);
 }
 if(!f)return null;
 if(f.on!==on){(p.array as Float32Array).set(on?f.candidate:f.base);(n.array as Float32Array).set(on?f.candidateNormals:f.normals);p.needsUpdate=true;n.needsUpdate=true;g.computeBoundingSphere();f.on=on;}
 return {...f.metrics,enabled:f.on};
}
