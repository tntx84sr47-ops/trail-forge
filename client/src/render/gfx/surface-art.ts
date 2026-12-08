/** Cached procedural surface textures for UV-mapped art only.
 * No synchronous generation in the frame loop: acquire during asset loading.
 * The same ORM texture uses green roughness and blue metalness, Three's convention.
 */
import * as THREE from 'three';
import {bakeSurface,weatherResponse,type SurfaceKind} from './surface-art-data.mjs';
export type {SurfaceKind};
export type SurfaceArtQuality='low'|'medium'|'high'|'ultra';
type Tile={map:THREE.DataTexture;normal:THREE.DataTexture;orm:THREE.DataTexture;refs:number};
const tiles=new Map<string,Tile>();
const SIZE:Record<SurfaceArtQuality,number>={low:32,medium:64,high:128,ultra:128};
export const surfaceArtStats={tiles:0,estimatedBytes:0};
function texture(data:Uint8Array,size:number,srgb:boolean){
 const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
 t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function refreshStats(){surfaceArtStats.tiles=tiles.size;surfaceArtStats.estimatedBytes=0;for(const t of tiles.values())surfaceArtStats.estimatedBytes+=Math.ceil(t.map.image.width**2*4*3*4/3);}
function acquire(kind:SurfaceKind,q:SurfaceArtQuality,age:number){
 const size=SIZE[q],level=Math.round(Math.min(1,Math.max(0,Number.isFinite(age)?age:0))*2)/2,key=kind+'|'+size+'|'+level;
 let tile=tiles.get(key);
 if(!tile){const b=bakeSurface(kind,size,42,level);tile={map:texture(b.albedo,size,true),normal:texture(b.normal,size,false),orm:texture(b.orm,size,false),refs:0};tiles.set(key,tile);}
 tile.refs++;refreshStats();return {tile,key};
}
export interface SurfaceArt {material:THREE.MeshStandardMaterial;setWet(wet:number,exposure?:number):void;dispose():void}
export function makeSurfaceArt(kind:SurfaceKind,q:SurfaceArtQuality='medium',age=0):SurfaceArt{
 const {tile,key}=acquire(kind,q,age);
 const material=new THREE.MeshStandardMaterial({color:0xffffff,map:tile.map,
 normalMap:q==='low'?null:tile.normal,roughnessMap:tile.orm,metalnessMap:tile.orm,roughness:1,metalness:1});
 material.name='surface-art:'+kind;
 const dry=weatherResponse(kind,0);let disposed=false;
 return {material,setWet(wet,exposure=1){if(disposed)return;const s=weatherResponse(kind,wet,exposure);
  material.color.setRGB(s.brightness,s.brightness,s.brightness);
  // Tile contains base roughness; multiplier gives target wet response without replacing the texture.
  material.roughness=Math.min(1,s.roughness/Math.max(.05,dry.roughness));
  material.normalScale.setScalar(s.normalStrength);
 },dispose(){if(disposed)return;disposed=true;material.dispose();if(--tile.refs===0){tile.map.dispose();tile.normal.dispose();tile.orm.dispose();tiles.delete(key);}refreshStats();}};
}
