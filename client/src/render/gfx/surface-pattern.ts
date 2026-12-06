/** REAL-A: deterministic tiny grayscale surface patterns for roughness, not albedo.
 * A shared 32² pattern per kind avoids downloading textures and minimizes GPU memory.
 * Applied only to surfaces with UVs; baked vertex-color meshes remain untouched.
 */
export type SurfaceKind = 'wood' | 'stone' | 'cloth' | 'leather' | 'iron';
export const SURFACE_KINDS:readonly SurfaceKind[] = ['wood','stone','cloth','leather','iron'];
const size=32;
const clamp=(v:number)=>Math.max(0,Math.min(255,Math.round(v)));
function noise(x:number,y:number,salt:number):number{
  let n=Math.imul((x+71)^salt,0x45d9f3b)^Math.imul((y+19)+salt,0x119de1f3);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967295;
}
/** RGBA bytes; stable across runs and platforms, for THREE.DataTexture. */
export function surfaceRoughnessPixels(kind:SurfaceKind):Uint8Array {
  const bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const n=noise(x,y,kind.length*109),coarse=noise(x>>2,y>>2,kind.length*283);
    const thread=(x%4===0||y%4===0)?14:-8;
    const grain=Math.sin((y+coarse*1.6)*Math.PI/2)*18;
    let v:number;
    switch(kind){
      case 'wood': v=174+grain+coarse*34+n*18;break;
      case 'stone':v=171+coarse*52+n*25;break;
      case 'cloth':v=205+thread+n*15;break;
      case 'leather':v=143+coarse*48+n*30;break;
      case 'iron':v=101+coarse*42+n*36;break;
    }
    const i=(y*size+x)*4;
    bytes[i]=bytes[i+1]=bytes[i+2]=clamp(v);
    bytes[i+3]=255;
  }
  return bytes;
}
export const SURFACE_PATTERN_SIZE=size;
