import * as THREE from 'three';
import {clothingWetness,type ClothingWeather} from '@shared/environment-response.ts';

interface OwnedMaterial { mesh:THREE.Mesh; source:THREE.Material|THREE.Material[]; assigned:THREE.Material|THREE.Material[]; copies:{material:THREE.MeshStandardMaterial;color:THREE.Color;roughness:number}[] }
/** Cosmetic wetness; never mutate the cached materials shared with NPCs. */
export class WetClothingView {
  private value=0;
  private scan=0;
  private root:THREE.Object3D|null=null;
  private readonly owned=new Map<THREE.Mesh,OwnedMaterial>();
  get wetness(){return this.value;}
  private release(mesh:THREE.Mesh,record:OwnedMaterial){
    if(mesh.material===record.assigned)mesh.material=record.source;
    for(const c of record.copies)c.material.dispose();
    this.owned.delete(mesh);
  }
  update(root:THREE.Object3D,env:ClothingWeather,dt:number){
    this.value=clothingWetness(this.value,env,dt);
    this.scan+=Math.max(0,dt);
    if(root!==this.root||this.scan>.5){
      if(root!==this.root){this.dispose();this.root=root;}
      this.scan=0;
      const seen=new Set<THREE.Mesh>();
      root.traverse(node=>{
        if(!node.name.startsWith('gear-'))return;
        node.traverse(child=>{
          if(!(child instanceof THREE.Mesh)||seen.has(child))return;
          seen.add(child);
          const existing=this.owned.get(child);
          if(existing&&child.material===existing.assigned)return;
          if(existing)this.release(child,existing);
          const source=child.material;
          const copies:OwnedMaterial['copies']=[];
          const clone=(m:THREE.Material)=>{
            if(!(m instanceof THREE.MeshStandardMaterial)||m.vertexColors)return m;
            const material=m.clone();
            // Preserve project-specific shader hooks, which Material.clone does not copy.
            material.onBeforeCompile=m.onBeforeCompile;
            material.customProgramCacheKey=m.customProgramCacheKey;
            copies.push({material,color:m.color.clone(),roughness:m.roughness});
            return material;
          };
          const assigned=Array.isArray(source)?source.map(clone):clone(source);
          if(!copies.length)return;
          child.material=assigned;
          this.owned.set(child,{mesh:child,source,assigned,copies});
        });
      });
      for(const [mesh,record] of this.owned)if(!seen.has(mesh))this.release(mesh,record);
    }
    for(const record of this.owned.values())for(const c of record.copies){
      c.material.color.copy(c.color).multiplyScalar(1-.22*this.value);
      c.material.roughness=c.roughness*(1-.32*this.value);
    }
  }
  dispose(){for(const [mesh,record] of this.owned)this.release(mesh,record);this.root=null;}
}
