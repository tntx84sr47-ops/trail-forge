/** Review-only far cross-quad for the existing regional art. No canvas or external texture. */
import * as THREE from 'three';
import { REGIONAL_ART, type RegionArt } from './regional-art-builder';
import { BUILDING_FOOTPRINT, type VillageBuilding, type WallMaterial } from './regional-village-buildings';
import { regionalLodRecipe } from './regional-village-lod-recipe.mjs';
import { regionalAtlasView } from './regional-village-atlas-raster.mjs';

const TILE=64;
type View=ReturnType<typeof regionalAtlasView>;
type Entry={horizontal:boolean;front:View['bounds'];side:View['bounds'];material:THREE.MeshBasicMaterial};
const cache=new Map<string,Entry>();
/** Same bounded module lifetime as the existing far atlas; no texture disposal by a building holder.
 * Only the five currently mapped kinds use this seat (75 variants, 2.344 MiB RGBA max).
 * The unused mill is rejected until its near silhouette is supported.
 */
function entry(kind:VillageBuilding,region:RegionArt,wall:WallMaterial):Entry {
 if(kind==='mill')throw new Error('mill has no current native seat');
 const key=kind+':'+region+':'+wall;
 const hit=cache.get(key);if(hit)return hit;
 const base=REGIONAL_ART[region];
 const palette=wall==='stone'?{...base,wood:base.stone}:wall==='metal'?{...base,wood:base.iron}:base;
 const [w,d]=BUILDING_FOOTPRINT[kind],parts=regionalLodRecipe(kind,region,'mid',w,d);
 const horizontal=kind==='dock';
 const front=regionalAtlasView(parts,palette,horizontal?'top':'front',TILE),side=regionalAtlasView(parts,palette,'side',TILE);
 const pixels=new Uint8Array(2*TILE*TILE*4);
 for(let row=0;row<TILE;row++){
  pixels.set(front.rgba.subarray(row*TILE*4,(row+1)*TILE*4),row*TILE*8);
  pixels.set(side.rgba.subarray(row*TILE*4,(row+1)*TILE*4),row*TILE*8+TILE*4);
 }
 const map=new THREE.DataTexture(pixels,TILE*2,TILE,THREE.RGBAFormat,THREE.UnsignedByteType);
 map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.generateMipmaps=false;
 map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
 const material=new THREE.MeshBasicMaterial({map,alphaTest:.5,transparent:false,side:THREE.DoubleSide,depthWrite:true});
 const next={horizontal,front:front.bounds,side:side.bounds,material};cache.set(key,next);return next;
}
/** One mesh, 4 triangles. Geometry is private; cached material/texture is shared. */
export function regionalFarImpostor(kind:VillageBuilding,region:RegionArt,wall:WallMaterial):THREE.Group {
 const e=entry(kind,region,wall),pos:number[]=[],uv:number[]=[];
 for(const [axis,bounds] of [['front',e.front],['side',e.side]] as const){
  const [l,r,b,t]=bounds,offset=axis==='front'?0:.5;
  const corners=[[l,b],[r,b],[r,t],[l,t]] as const;
  const tex=[[offset,0],[offset+.5,0],[offset+.5,1],[offset,1]] as const;
  for(const i of [0,1,2,0,2,3]){
   const [u,y]=corners[i]!;
   if(axis==='front') { if(e.horizontal)pos.push(u,.55,-y);else pos.push(u,y,0); }else pos.push(0,y,-u);
   uv.push(...tex[i]!);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
 const mesh=new THREE.Mesh(geo,e.material);mesh.castShadow=mesh.receiveShadow=false;
 const g=new THREE.Group();g.name='regional-far-atlas';g.userData.sharedGeometry=false;g.add(mesh);return g;
}
