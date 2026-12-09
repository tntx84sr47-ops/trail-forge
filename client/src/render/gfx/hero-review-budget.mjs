/** Explicit lab budget; balanced retains the previous quality. */
export function shadowResolution(profile){return profile==='economy'?512:1024;}
export function textureArrayBytes(size,kinds,maps=3){return size*size*4*kinds*maps;}
export function budgetSnapshot({calls,triangles,geometries,textures,width,height,shadowSize}){
 const n=v=>Number.isFinite(v)&&v>=0?Math.floor(v):0;
 return {calls:n(calls),triangles:n(triangles),geometries:n(geometries),textures:n(textures),pixels:n(width)*n(height),shadowSize:n(shadowSize)};
}
