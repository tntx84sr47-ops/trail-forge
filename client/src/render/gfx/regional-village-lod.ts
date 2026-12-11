/** NG04: same regional building silhouette across distance tiers, one merged geometry. Review only. */
import * as THREE from 'three';
import { RegionalMeshBuilder, REGIONAL_ART, type RegionArt, type V3 } from './regional-art-builder';
import { BUILDING_FOOTPRINT, type VillageBuilding, type WallMaterial } from './regional-village-buildings';
import { regionalLodRecipe } from './regional-village-lod-recipe.mjs';
/** Closed triangular prism with outward winding; bottom at y=0. */
function gable(size:V3):THREE.BufferGeometry {
 const [w,h,d]=size,x=w/2,z=d/2;
 const v:V3[]=[[-x,0,z],[x,0,z],[0,h,z],[-x,0,-z],[x,0,-z],[0,h,-z]];
 const faces=[[0,1,2],[3,5,4],[0,2,5],[0,5,3],[1,4,5],[1,5,2],[0,3,4],[0,4,1]];
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(faces.flatMap(f=>f.flatMap(i=>v[i]!)),3));
 geo.computeVertexNormals();return geo;
}
export function regionalVillageLod(kind:VillageBuilding,region:RegionArt,detail:'mid'|'far',material:WallMaterial){
 const base=REGIONAL_ART[region];const p=material==='stone'?{...base,wood:base.stone}:material==='metal'?{...base,wood:base.iron}:base;
 const [w,d]=BUILDING_FOOTPRINT[kind],b=new RegionalMeshBuilder();
 for(const part of regionalLodRecipe(kind,region,detail,w,d)){
  if(part.shape==='box')b.box(part.p,part.size,p[part.key]);
  else b.add(gable(part.size),p[part.key],part.p);
 }
 return b.finish();
}
