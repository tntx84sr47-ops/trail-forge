import type {Object3D} from 'three';
import {hasVisibleHeldMesh} from './hero-live-action.mjs';
/** A worn item owns the foot silhouette. Never mutate the gear socket or its
 * children, inventory, or materials. Base meshes remain allocated for immediate
 * unequip; caller owns their disposal. Socket-local visibility preserves the
 * selection while the entire hero is hidden in first person. */
export function syncFootwearLayer(socket:Object3D|undefined,base:readonly Object3D[]):boolean{
 const worn=hasVisibleHeldMesh(socket);
 for(const mesh of base)mesh.visible=!worn;
 return worn;
}
