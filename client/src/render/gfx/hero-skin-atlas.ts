import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-skin.json';
export type HeroAtlasStatus='off'|'loading'|'ready'|'failed';
/** Adult reference skin only. The atlas already contains pigment, so do not
 * multiply it by the legacy flat skin tint or vertex pigment masks.
 * Procedural normal/roughness remain provisional. No external network load. */
export class HeroSkinAtlas{
 private readonly material:THREE.MeshStandardMaterial;
 private readonly oldMap:THREE.Texture|null;
 private readonly oldColor:THREE.Color;
 private texture:THREE.Texture|undefined;
 private enabled=false;private ready=false;private failed=false;private disposed=false;
 private enhanced=true;
 constructor(material:THREE.MeshStandardMaterial){
  this.material=material;this.oldMap=material.map;this.oldColor=material.color.clone();
 }
 get status():HeroAtlasStatus{return !this.enabled?'off':this.failed?'failed':this.ready?'ready':'loading';}
 setEnabled(on:boolean){
  if(this.disposed)return;this.enabled=on;
  if(on&&!this.texture&&!this.failed){
   const t=new THREE.TextureLoader().load('data:image/jpeg;base64,'+asset.data,
    ()=>{if(!this.disposed){this.ready=true;this.apply();}},
    undefined,()=>{if(!this.disposed){this.failed=true;this.apply();}});
   t.colorSpace=THREE.SRGBColorSpace;t.flipY=true;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
   t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;
   this.texture=t;
  }
  this.apply();
 }
 setFinish(on:boolean){if(!this.disposed){this.enhanced=on;this.apply();}}
 private apply(){
  const m=this.material,use=this.enabled&&this.ready&&!!this.texture&&!this.failed;
  m.map=use?this.texture!:this.oldMap;
  if(use)m.color.set(0xffffff);else m.color.copy(this.oldColor);
  m.vertexColors=!use&&this.enhanced;
  const scale=use?.14:this.enhanced?.22:.48;m.normalScale.set(scale,scale);
  m.roughness=use?.84:this.enhanced?.86:1;
  m.needsUpdate=true;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.texture?.dispose();this.texture=undefined;}
}
