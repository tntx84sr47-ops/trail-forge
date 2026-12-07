import * as THREE from 'three';
import {clothingWetness,type ClothingWeather} from '@shared/environment-response.ts';

/** Cosmetic wetness only. Restrict edits to the equipped clothing groups;
 * the baked hero body includes skin and must not be globally recoloured.
 */
export class WetClothingView {
  private value=0;
  private scan=0;
  private root:THREE.Object3D|null=null;
  private readonly original=new WeakMap<THREE.MeshStandardMaterial,{color:THREE.Color;roughness:number}>();
  private materials:THREE.MeshStandardMaterial[]=[];
  get wetness(){return this.value;}
  update(root:THREE.Object3D,env:ClothingWeather,dt:number){
    this.value=clothingWetness(this.value,env,dt);
    this.scan+=Math.max(0,dt);
    if(root!==this.root||this.scan>.5){
      this.root=root;this.scan=0;
      const set=new Set<THREE.MeshStandardMaterial>();
      root.traverse(node=>{
        if(!node.name.startsWith('gear-'))return;
        node.traverse(child=>{
          if(!(child instanceof THREE.Mesh))return;
          for(const m of Array.isArray(child.material)?child.material:[child.material]){
            if(m instanceof THREE.MeshStandardMaterial&&!m.vertexColors)set.add(m);
          }
        });
      });
      this.materials=[...set];
    }
    for(const m of this.materials){
      let base=this.original.get(m);
      if(!base){base={color:m.color.clone(),roughness:m.roughness};this.original.set(m,base);}
      m.color.copy(base.color).multiplyScalar(1-.22*this.value);
      m.roughness=base.roughness*(1-.32*this.value);
    }
  }
}
