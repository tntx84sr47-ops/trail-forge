import * as THREE from 'three';
import {heroHairProfile} from './hero-hair-profile.mjs';
import {hairlineTaper} from './hero-hairline.mjs';
/** Short swept crop for the existing adult pilot. Hair roots are sampled from
 * the actual scalp triangles, not from a generic sphere. Ribbons are solid
 * tapered geometry (no alpha sorting, no simulation, one extra draw). */
export function buildHeroHairGroom(scalp:THREE.BufferGeometry,hair:string,count=620,regional=false,age=25):THREE.Mesh{
 const p=scalp.getAttribute('position'),n=scalp.getAttribute('normal'),idx=scalp.index!,distance=scalp.getAttribute('hairlineDistance');
 const areas:number[]=[],tris:number[][]=[];let total=0;
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
 for(let i=0;i<idx.count;i+=3){const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
  a.fromBufferAttribute(p,tri[0]!);b.fromBufferAttribute(p,tri[1]!);c.fromBufferAttribute(p,tri[2]!);
  const area=ab.subVectors(b,a).cross(ac.subVectors(c,a)).length()*.5;if(area<1e-10)continue;
  total+=area;areas.push(total);tris.push(tri);}
 let seed=84291;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 const base=new THREE.Color(hair),root=new THREE.Vector3(),normal=new THREE.Vector3(),flow=new THREE.Vector3(),side=new THREE.Vector3();
 for(let i=0;i<count&&total>0;i++){
  const pick=rand()*total;let lo=0,hi=areas.length-1;
  while(lo<hi){const mid=(lo+hi)>>>1;if(areas[mid]!<pick)lo=mid+1;else hi=mid;}
  const tri=tris[lo]!,u=Math.sqrt(rand()),v=rand(),w=[1-u,u*(1-v),u*v];
  root.set(0,0,0);normal.set(0,0,0);
  for(let j=0;j<3;j++){root.addScaledVector(a.fromBufferAttribute(p,tri[j]!),w[j]!);normal.addScaledVector(b.fromBufferAttribute(n,tri[j]!),w[j]!);}
  normal.normalize();
  flow.set(.25+(rand()-.5)*.30,-.15,-1);flow.addScaledVector(normal,-flow.dot(normal));
  if(flow.lengthSq()<.0001)flow.set(1,0,0).addScaledVector(normal,-normal.x);
  flow.normalize();side.crossVectors(normal,flow).normalize();
  const crown=Math.max(0,Math.min(1,(root.y-.07)/.09));
  const len=(.010+.015*crown)*(.65+.7*rand()),width=(.0016+.0012*rand());
  const shade=.72+.4*rand(),start=positions.length/3;
  const profile=regional?heroHairProfile(root.toArray(),normal.toArray(),(shade-.72)/.4,age):null;
  if(profile){flow.fromArray(profile.tangent);side.fromArray(profile.side);}
  const taper=regional&&distance?hairlineTaper(tri.reduce((sum,id,j)=>sum+distance.getX(id)*w[j]!,0)):null;
  const strandLength=(profile?.length??len)*(taper?.length??1),strandWidth=(profile?.width??width)*(taper?.width??1);
  const pigment=profile?base.clone().lerp(new THREE.Color('#aaa29a'),profile.gray):base;
  for(let j=0;j<4;j++){
   const t=j/3,center=root.clone().addScaledVector(normal,.0005+strandLength*(profile?.lift??.42)*(taper?.lift??1)*Math.sin(t*Math.PI*.76)).addScaledVector(flow,strandLength*t*.86);
   const half=strandWidth*(1-t*.94),k=(profile?.shade??shade)*(.72+.37*t);
   for(const sign of [-1,1]){const q=center.clone().addScaledVector(side,half*sign);positions.push(q.x,q.y,q.z);colors.push(pigment.r*k,pigment.g*k,pigment.b*k);}
   if(j<3){const q=start+j*2;indices.push(q,q+2,q+1,q+1,q+2,q+3);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,m);mesh.name=regional?'hero-regional-crop-ribbons':'hero-short-crop-ribbons';mesh.castShadow=false;return mesh;
}
