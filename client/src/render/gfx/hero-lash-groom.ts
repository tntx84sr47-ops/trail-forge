import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-lashes.json';
import {heroAgeArt} from './hero-age-art.ts';
import type {FaceSample} from './hero-facial-performance.ts';
/** The authored helper sheets are a guide only. Thin tapered ribbons avoid
 * painting opaque black sheets over the eyelids. Each point is a fixed
 * barycentric combination of the original helper quad, including morphs. */
type Mix={ids:number[];w:number[]};
function point(p:readonly number[],m:Mix,axis:number){return m.ids.reduce((s,i,k)=>s+p[i*3+axis]!*m.w[k]!,0);}
function quadMix(ids:number[],u:number,v:number):Mix{return {ids,w:[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v]};}
function ribbons(rest:readonly number[]):Mix[]{
 const result:Mix[]=[];
 for(let k=0;k<asset.indices.length;k+=6){
  const a=asset.indices[k]!,b=asset.indices[k+1]!,c=asset.indices[k+2]!,d=asset.indices[k+5]!;
  if(asset.indices[k+3]!==a||asset.indices[k+4]!==c)continue;
  let q=[a,b,c,d];
  const depth=(a:number,b:number)=>Math.abs(rest[a*3+2]!-rest[b*3+2]!);
  // u follows the eyelid, v runs toward the more anterior edge.
  if(depth(a,b)+depth(d,c)>depth(a,d)+depth(b,c))q=[a,d,c,b];
  if(rest[q[0]!*3+2]!+rest[q[1]!*3+2]!>rest[q[2]!*3+2]!+rest[q[3]!*3+2]!)q=[q[3]!,q[2]!,q[1]!,q[0]!];
  const u=.36+.22*(.5+.5*Math.sin(k*12.9898)),w=.035,len=.76+.18*(.5+.5*Math.sin(k*4.351));
  result.push(quadMix(q,u-w,0),quadMix(q,u+w,0),quadMix(q,u+.006,len),quadMix(q,u-.006,len));
 }
 return result;
}
export function createHeroLashes(age:number,offset:readonly number[],hair:string):THREE.Mesh{
 const a=heroAgeArt(age),rest=asset.positions.map((v,i)=>v+asset.young[i]!*(1-a.child-a.mature)+asset.child[i]!*a.child+asset.old[i]!*a.mature);
 const guide=ribbons(rest),positions:number[]=[],indices:number[]=[];
 for(const m of guide)for(let j=0;j<3;j++)positions.push(point(rest,m,j)-offset[j]!);
 for(let i=0;i<guide.length;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
 g.morphTargetsRelative=true;g.morphAttributes.position=[];
 for(const [name,delta] of [['left',asset.left],['right',asset.right]] as const){
  const values=guide.flatMap(m=>[0,1,2].map(axis=>point(delta,m,axis)));
  const attr=new THREE.Float32BufferAttribute(values,3);attr.name=name;g.morphAttributes.position.push(attr);
 }
 const m=new THREE.MeshStandardMaterial({color:new THREE.Color(hair).lerp(new THREE.Color('#251a16'),.65),roughness:.88,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,m);mesh.name='hero-authored-lashes';mesh.updateMorphTargets();mesh.castShadow=false;mesh.frustumCulled=false;
 return mesh;
}
export function updateHeroLashes(mesh:THREE.Mesh,s:FaceSample){const w=mesh.morphTargetInfluences,d=mesh.morphTargetDictionary;if(w&&d){w[d.left!]=s.leftBlink;w[d.right!]=s.rightBlink;}}
