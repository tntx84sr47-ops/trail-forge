import * as THREE from 'three';
/** Procedural neutral twill/linen study; not a scanned textile. Tileable
 * detail is kept small and independent of the shared actor material cache. */
export function makeHeroTailoredFabric(){
 const size=128,n=size*size*4,albedo=new Uint8Array(n),normal=new Uint8Array(n),roughness=new Uint8Array(n);
 const tau=Math.PI*2,clamp=(v:number)=>Math.max(0,Math.min(1,v)),byte=(v:number)=>Math.round(clamp(v)*255);
 function sample(u:number,v:number){
  const warp=Math.cos(tau*u*24),weft=Math.cos(tau*v*24),twill=Math.cos(tau*(u*12+v*12));
  const slub=Math.sin(tau*(u*3+v*5))*.4+Math.cos(tau*(u*7-v*4))*.6;
  return {height:.16*(warp+weft)+.13*twill+.045*slub,tone:.94+.018*(warp+weft)+.025*twill+.012*slub,rough:.82+.035*twill+.025*slub};
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,h=1/size,s=sample(u,v),i=(y*size+x)*4;
  const dx=(sample(u+h,v).height-sample(u-h,v).height)*.65,dy=(sample(u,v+h).height-sample(u,v-h).height)*.65,l=Math.hypot(dx,dy,1);
  const c=byte(s.tone),r=byte(s.rough);albedo.set([c,c,c,255],i);roughness.set([r,r,r,255],i);
  normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],i);
 }
 function texture(data:Uint8Array,srgb:boolean){
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
 }
 const map=texture(albedo,true),normalMap=texture(normal,false),roughnessMap=texture(roughness,false);
 return {map,normalMap,roughnessMap,dispose(){map.dispose();normalMap.dispose();roughnessMap.dispose();}};
}
