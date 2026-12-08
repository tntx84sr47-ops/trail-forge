import * as THREE from 'three';
import {makeActorSurfaceMaps,type ActorSurfaceKind} from './actor-surface-maps.ts';
type Maps={map:THREE.DataTexture;normalMap:THREE.DataTexture;roughnessMap:THREE.DataTexture};
const cache=new Map<ActorSurfaceKind,Maps>();
/** Shared, lazy and renderer-independent CPU textures. No per-actor map allocation.
 * Material.dispose() does NOT dispose maps; explicit teardown only after all actors. */
function getMaps(kind:ActorSurfaceKind):Maps{
 const existing=cache.get(kind);if(existing)return existing;
 const s=makeActorSurfaceMaps(kind,256);
 const tex=(data:Uint8Array,color:boolean)=>{
  const t=new THREE.DataTexture(data,s.size,s.size,THREE.RGBAFormat);
  t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
 };
 const maps={map:tex(s.albedo,true),normalMap:tex(s.normal,false),roughnessMap:tex(s.roughness,false)};
 cache.set(kind,maps);return maps;
}
export function actorSurfaceMaterial(kind:ActorSurfaceKind,detail:'near'|'mid'):THREE.MeshStandardMaterial{
 const base={vertexColors:true,metalness:0,roughness:kind==='skin'?.66:kind==='hair'?.62:kind==='linen'?.86:kind==='hoof'?.72:.73};
 // Mid distance: smooth baked silhouette and vertex colour only.
 if(detail==='mid')return new THREE.MeshStandardMaterial(base);
 const maps=getMaps(kind);
 return new THREE.MeshStandardMaterial({...base,...maps,roughness:1,normalScale:new THREE.Vector2(kind==='skin'?.48:kind==='linen'?.65:.55,kind==='skin'?.48:kind==='linen'?.65:.55)});
}
export function releaseActorSurfaceMaps():void{
 for(const maps of cache.values()){maps.map.dispose();maps.normalMap.dispose();maps.roughnessMap.dispose();}cache.clear();
}
/** Preserve smooth normals when splitting an angular UV seam for rendering.
 * Source mesh topology remains unchanged. Only seam-crossing triangles use
 * duplicated u+1 vertices; normals copied, not recomputed at the seam. */
export function splitAngularUVSeam(g:THREE.BufferGeometry):THREE.BufferGeometry{
 const ix=g.index;if(!ix)return g;
 const uv=g.getAttribute('uv');if(!uv)return g;
 const names=['position','normal','color','uv'] as const;
 const data=names.map(name=>Array.from(g.getAttribute(name).array));
 const counts=names.map(name=>g.getAttribute(name).itemSize);
 const indices=Array.from(ix.array),dup=new Map<number,number>();
 for(let i=0;i<indices.length;i+=3){
  const tri=indices.slice(i,i+3),us=tri.map(j=>uv.getX(j));
  if(Math.max(...us)-Math.min(...us)<=.5)continue;
  for(let j=0;j<3;j++){
   const old=tri[j]!;if(us[j]!>=.5)continue;
   let n=dup.get(old);
   if(n===undefined){
    n=data[0]!.length/3;dup.set(old,n);
    for(let k=0;k<names.length;k++){
      const c=counts[k]!,src=data[k]!.slice(old*c,(old+1)*c);
      if(names[k]==='uv')src[0]=src[0]!+1;
      data[k]!.push(...src);
    }
   }
   indices[i+j]=n;
  }
 }
 for(let i=0;i<names.length;i++)g.setAttribute(names[i]!,new THREE.Float32BufferAttribute(data[i]!,counts[i]!));
 g.setIndex(indices);return g;
}
