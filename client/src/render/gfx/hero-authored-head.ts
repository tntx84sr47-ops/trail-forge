import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-head.json';
import shape from '../../../../data/art-manifest/hero-authored-morphs.json';
import eyeTexture from '../../../../data/art-manifest/hero-authored-eye-texture.json';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
type MeshData={positions:number[];uv:number[];indices:number[];sourceMap:number[]};
/** CC0 authored MakeHuman topology. Fixed adult male pilot, not the age-14
 * model. Preserve original UVs and weld smooth normals by source vertex. */
// The young-adult target moves the eyes as well as the head. Compute a
// single rigid offset from the *morphed* eye bounds, not from raw mesh data.
// Match the legacy adult eye anchor; head/eye/neck keep a common transform.
function eyeOffset():[number,number,number]{
 const p=asset.eyes.positions.map((v,i)=>v+(shape.eyes[i]??0));
 const mid=(axis:number)=>{let lo=Infinity,hi=-Infinity;for(let i=axis;i<p.length;i+=3){lo=Math.min(lo,p[i]!);hi=Math.max(hi,p[i]!);}return (lo+hi)/2;};
 return [mid(0),mid(1)-.03,mid(2)-.14];
}
const OFFSET=eyeOffset();
function geometry(data:MeshData,delta:number[]):THREE.BufferGeometry{
 const p=data.positions.map((v,i)=>v+(delta[i]??0)-OFFSET[i%3]!);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);g.computeVertexNormals();
 const n=g.getAttribute('normal'),sum=new Map<number,THREE.Vector3>();
 for(let i=0;i<n.count;i++){const id=data.sourceMap[i]!;let v=sum.get(id);if(!v){v=new THREE.Vector3();sum.set(id,v);}v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i);}
 for(let i=0;i<n.count;i++){const v=sum.get(data.sourceMap[i]!)!.clone().normalize();n.setXYZ(i,v.x,v.y,v.z);}
 g.computeBoundingSphere();return g;
}
export function createAuthoredHeroHead(skin:string,hair:string):THREE.Group{
 const root=new THREE.Group();root.name='art-authored-hero-head';
 const g=geometry(asset.head,shape.head),mat=actorSurfaceMaterial('skin','near');mat.vertexColors=false;mat.color.set(skin);
 const head=new THREE.Mesh(g,mat);head.name='authored-head';head.castShadow=true;root.add(head);
 const tex=new THREE.TextureLoader().load('data:image/png;base64,'+eyeTexture.data);
 tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;
 const eyes=new THREE.Mesh(geometry(asset.eyes,shape.eyes),new THREE.MeshStandardMaterial({map:tex,roughness:.25}));eyes.name='authored-eyes';root.add(eyes);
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
 return root;
}
/** Each head owns only its eye texture; shared microdetail maps survive. */
export function disposeAuthoredHeroHead(root:THREE.Group):void{
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=o.material as THREE.MeshStandardMaterial;if(o.name==='authored-eyes')m.map?.dispose();m.dispose();}});root.removeFromParent();
}
