import * as THREE from 'three';
import asset from '../../../../data/art-manifest/hero-authored-skin.json';
import headAsset from '../../../../data/art-manifest/hero-authored-head.json';
import {neckUVSamples,sampleNeckColor,sampleEdgeLinear} from './hero-neck-calibration.mjs';
import {neckBoundary} from './hero-neck-bridge.mjs';
const edgeIndices=neckBoundary(headAsset.head.positions,headAsset.head.indices,headAsset.head.sourceMap) as number[]|null;
export interface HeroNeckReference{rgb:number[];linear:number[];samples:number;mad:number[]}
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
 private reference:HeroNeckReference|null=null;
 private edge:number[][]|null=null;
 get edgeColors(){return this.enabled&&this.ready&&!this.failed?this.edge:null;}
 get neckReference():HeroNeckReference|null{return this.enabled&&this.ready&&!this.failed?this.reference:null;}
 constructor(material:THREE.MeshStandardMaterial){
  this.material=material;this.oldMap=material.map;this.oldColor=material.color.clone();
 }
 get status():HeroAtlasStatus{return !this.enabled?'off':this.failed?'failed':this.ready?'ready':'loading';}
 setEnabled(on:boolean){
  if(this.disposed)return;this.enabled=on;
  if(on&&!this.texture&&!this.failed){
   const t=new THREE.TextureLoader().load('data:image/jpeg;base64,'+asset.data,
    loaded=>{if(!this.disposed){
     this.reference=this.readNeck(loaded);this.ready=true;this.apply();
    }},
    undefined,()=>{if(!this.disposed){this.failed=true;this.apply();}});
   t.colorSpace=THREE.SRGBColorSpace;t.flipY=true;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
   t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;
   this.texture=t;
  }
  this.apply();
 }
 setFinish(on:boolean){if(!this.disposed){this.enhanced=on;this.apply();}}
 private readNeck(texture:THREE.Texture):HeroNeckReference|null{
  // Canvas sampling uses the same vertical orientation as the flipped OBJ atlas.
  // This is optional; a failed read never blocks the original atlas.
  try{
   const image=texture.image as HTMLImageElement;
   if(!image||image.width!==asset.width||image.height!==asset.height)return null;
   const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
   ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   this.edge=edgeIndices?sampleEdgeLinear(edgeIndices.map(i=>[headAsset.head.uv[i*2]!,headAsset.head.uv[i*2+1]!]),data,canvas.width,canvas.height):null;
   return sampleNeckColor(neckUVSamples(headAsset.head),data,canvas.width,canvas.height);
  }catch{return null;}
 }
 private apply(){
  const m=this.material,use=this.enabled&&this.ready&&!!this.texture&&!this.failed;
  m.map=use?this.texture!:this.oldMap;
  if(use)m.color.set(0xffffff);else m.color.copy(this.oldColor);
  m.vertexColors=!use&&this.enhanced;
  const scale=use?.14:this.enhanced?.22:.48;m.normalScale.set(scale,scale);
  m.roughness=use?.84:this.enhanced?.86:1;
  m.needsUpdate=true;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.texture?.dispose();this.texture=undefined;this.reference=null;this.edge=null;}
}
