import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tackShapes, type TackAnchor, type TackShape } from './horse-tack-shapes.ts';
import type { TackArtPiece,TackDetail } from './horse-tack-art-spec.ts';

function geometry(s:TackShape):THREE.BufferGeometry{
 if(s.kind==='oval'){
   const g=new THREE.SphereGeometry(1,12,8);
   g.scale(...s.size);g.rotateZ(s.rot??0);g.translate(...s.at);return g;
 }
 if(s.kind==='tube'){
   const curve=new THREE.CatmullRomCurve3(s.points.map(p=>new THREE.Vector3(...p)),s.closed??false,'centripetal');
   return new THREE.TubeGeometry(curve,Math.min(28,Math.max(8,s.points.length*3)),s.radius,5,s.closed??false);
 }
 const vertices=s.rows.flat(1).flat(),indices:number[]=[];
 const w=s.rows[0]!.length;
 for(let y=0;y<s.rows.length-1;y++)for(let x=0;x<w-1;x++){
   const i=y*w+x;indices.push(i,i+w,i+1,i+1,i+w,i+w+1);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
 // Merging requires matching attributes even when a texture is not sampled.
 g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2));return g;
}
export type TackMeshMap=Map<TackAnchor,THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>>;
/** One mesh per animation anchor, not per accessory. No shared material
 * mutations. Body/head <=2 calls; near horseshoes optionally add 4. */
export function buildTackArt(pieces:readonly TackArtPiece[],detail:TackDetail):TackMeshMap{
 const batches=new Map<TackAnchor,THREE.BufferGeometry[]>();
 for(const p of pieces)for(const part of tackShapes(p,detail)){
   const original=geometry(part.shape),g=original.index?original.toNonIndexed():original;
   if(g!==original)original.dispose();
   const count=g.attributes.position.count,c=new THREE.Color(part.shape.color),colors=new Float32Array(count*3);
   for(let i=0;i<count;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
   g.setAttribute('color',new THREE.BufferAttribute(colors,3));
   const list=batches.get(part.anchor)??[];list.push(g);batches.set(part.anchor,list);
 }
 const out:TackMeshMap=new Map();
 for(const [anchor,list] of batches){
   const geo=mergeGeometries(list,false);for(const g of list)g.dispose();
   if(!geo)continue;
   const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.04,side:THREE.DoubleSide});
   const mesh=new THREE.Mesh(geo,mat);mesh.name='art-horse-tack:'+anchor;
   mesh.receiveShadow=true;mesh.castShadow=false;mesh.raycast=()=>{};
   out.set(anchor,mesh);
 }
 return out;
}
export function disposeTackArt(map:TackMeshMap):void{
 for(const mesh of map.values()){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}
 map.clear();
}
