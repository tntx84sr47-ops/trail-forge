import * as THREE from 'three';
import {SKIN_TONES,type HeroLook} from '@shared/hero-look.ts';
import {actorSurfaceMaterial} from '../render/gfx/actor-surface-material.ts';
import {exposedHeroCut,splitHeroSurfaceIndices} from './hero-live-surface-policy.mjs';

/** Review-only adapter for the existing segmented limbs. The current model paints
 * exposed areas skin-colored but assigns linen normal/roughness to the entire
 * limb. Reuse the existing skin material for exposed triangles; no new vertex,
 * bone, UV, normal, weight or pose. Centroid classification is a provisional
 * material boundary, not final cuff topology. */
export function installLiveSkinMaterials(root:THREE.Object3D,look:HeroLook){
  const cleanup:(()=>void)[]=[];
  let meshes=0,skinTriangles=0,clothTriangles=0;
  const tone=new THREE.Color(SKIN_TONES[look.skin]??SKIN_TONES[1]!);
  const dispose=()=>{for(const undo of cleanup.splice(0).reverse())undo();};
  try{
    root.traverse(o=>{
      if(!(o instanceof THREE.SkinnedMesh))return;
      const kind=o.name==='art-hero-weighted-arm'?'arm':o.name==='art-hero-weighted-leg'?'leg':null;
      if(!kind)return;
      const cut=exposedHeroCut(kind,look.top,look.bottom);
      if(cut===null)return;
      const g=o.geometry,oldIndex=g.index,p=g.getAttribute('position'),color=g.getAttribute('color');
      const oldMaterial=o.material;
      if(!oldIndex||!p||!color||Array.isArray(oldMaterial)||g.groups.length)return;
      const y=Float32Array.from({length:p.count},(_,i)=>p.getY(i));
      const plan=splitHeroSurfaceIndices(oldIndex.array,y,cut);
      if(!plan.skinCount)return;
      const skin=actorSurfaceMaterial('skin','near');
      skin.normalScale.set(.22,.22);
      skin.roughness=.86;
      // The original loft's center cap has the cloth color even below the cut.
      // Correct only fully exposed vertices; keep the existing mixed edge tint.
      // Retain the existing BufferAttribute identity so the renderer can update
      // the same GPU index buffer rather than losing the temporary one on restore.
      const oldIndices=oldIndex.array.slice();
      const oldColors=color.array.slice();
      cleanup.push(()=>{
        o.material=oldMaterial;
        oldIndex.array.set(oldIndices);oldIndex.needsUpdate=true;
        g.clearGroups();
        color.array.set(oldColors);color.needsUpdate=true;
        skin.dispose(); // shared textures remain owned by actorSurfaceMaterial
      });
      oldIndex.array.set(plan.indices);oldIndex.needsUpdate=true;
      g.clearGroups();
      if(plan.clothCount)g.addGroup(0,plan.clothCount,0);
      g.addGroup(plan.clothCount,plan.skinCount,1);
      o.material=[oldMaterial,skin];
      for(let i=0;i<p.count;i++)if(y[i]!<cut-.01)color.setXYZ(i,tone.r,tone.g,tone.b);
      color.needsUpdate=true;
      meshes++;skinTriangles+=plan.skinCount/3;clothTriangles+=plan.clothCount/3;
    });
  }catch(error){dispose();throw error;}
  return {meshes,skinTriangles,clothTriangles,dispose};
}
