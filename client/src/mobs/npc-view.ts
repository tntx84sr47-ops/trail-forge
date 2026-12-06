import * as THREE from 'three';
import {createHeroAdult,disposeRig} from '../actors/hero-adult';
import {sanitizeHeroLook,type HeroLook} from '@shared/hero-look.ts';
import {npcProfile} from './npc-profiles';

/** Align the lowest mesh of the standing actor with its root's ground anchor.
 * The placement system remains responsible for choosing the TERRAIN height.
 * Adjust the body, not the root, so future world placement is not overwritten.
 */
export function alignStoryNpcSoles(root:THREE.Object3D):number {
  const body=root.getObjectByName('hero-body');
  if(!body)return 0;
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(body);
  if(bounds.isEmpty()||!Number.isFinite(bounds.min.y))return 0;
  const worldScale=new THREE.Vector3();
  root.getWorldScale(worldScale);
  if(!Number.isFinite(worldScale.y)||Math.abs(worldScale.y)<1e-6)return 0;
  // Convert the bounding-box offset back to the root's local coordinate system.
  const localOffset=bounds.min.y/worldScale.y;
  body.position.y-=localOffset;
  root.updateMatrixWorld(true);
  return localOffset;
}
export function createStoryNpc(id:string,overrides?:Partial<HeroLook>){
  const p=npcProfile(id);
  if(!p)return null;
  const look=sanitizeHeroLook({...p.look,...overrides});
  const rig=createHeroAdult(look);
  rig.root.name=id;
  rig.root.scale.multiplyScalar(p.scale);
  // Spectral characters intentionally have a separate presentation contract.
  if(!p.spirit)alignStoryNpcSoles(rig.root);
  if(p.spirit){
    const seen=new Set<THREE.Material>();
    rig.root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      for(const m of Array.isArray(o.material)?o.material:[o.material])if(!seen.has(m)){
        seen.add(m);m.transparent=true;m.opacity=.64;m.depthWrite=false;
        if(m instanceof THREE.MeshStandardMaterial){m.emissive.set('#8e86bd');m.emissiveIntensity=.3;}
      }
    });
  }
  const tmp=new THREE.Vector3(),camPos=new THREE.Vector3();
  let acc=0;
  let shown=true;
  return {
    rig,
    group:rig.root,
    setState(anim:string){rig.setAnim(anim);},
    update(dt:number,camera:THREE.Camera){
      rig.root.getWorldPosition(tmp);
      camera.getWorldPosition(camPos);
      const d=tmp.distanceTo(camPos);
      // Two distinct thresholds prevent frame-by-frame popping at the cull edge.
      if(shown&&d>82)shown=false;
      else if(!shown&&d<78)shown=true;
      rig.root.visible=shown;
      if(d>60)return;
      acc+=dt;
      if(d>30&&acc<1/15)return;
      rig.update(Math.min(acc,.1),camera);
      acc=0;
    },
    dispose(){rig.root.removeFromParent();disposeRig(rig);}
  };
}
