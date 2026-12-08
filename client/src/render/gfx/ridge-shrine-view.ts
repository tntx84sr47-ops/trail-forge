import { createLantern,type LanternView } from '../../mobs/dungeon-view.ts';
import * as THREE from 'three';
import { createRidgeShrineShell,disposeRidgeShrineShell } from './ridge-shrine-mesh.ts';
/** Drop-in factory for the single approved ridge vertical slice.
 * Base view still owns crystal, state timing, light/radius and disposal.
 * The original architectural meshes are hidden, not rendered underneath.
 * Use only when the opt-in art flag is enabled. */
export function createRidgeArtLantern(radius=6):LanternView{
 const original=createLantern('ridge',radius);
 const old=original.group.children.filter(o=>o instanceof THREE.InstancedMesh);
 const shell=createRidgeShrineShell();
 if(!shell.children.length){disposeRidgeShrineShell(shell);return original;}
 for(const mesh of old)mesh.visible=false;
 original.group.add(shell);
 const dispose=original.dispose.bind(original);
 original.dispose=()=>{disposeRidgeShrineShell(shell);dispose();};
 return original;
}
