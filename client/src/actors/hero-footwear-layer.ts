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

export type FootwearReceipt={socket:string;worn:string[];baseVisible:boolean[]};
/** Reuse diagnostic snapshot when observed names and visibility are unchanged.
 * Compare names instead of identities: replacing an equipped mesh with the
 * same model need not allocate a new diagnostic record. */
export function footwearReceipt(previous:FootwearReceipt|undefined,socket:Object3D|undefined,base:readonly Object3D[]):FootwearReceipt{
 const name=socket?.name??'',children=socket?.children;
 if(previous&&previous.socket===name&&previous.worn.length===(children?.length??0)&&
    previous.baseVisible.length===base.length&&
    previous.worn.every((n,i)=>n===children?.[i]?.name)&&
    previous.baseVisible.every((v,i)=>v===base[i]?.visible))return previous;
 return {socket:name,worn:children?.map(o=>o.name)??[],baseVisible:base.map(m=>m.visible)};
}
