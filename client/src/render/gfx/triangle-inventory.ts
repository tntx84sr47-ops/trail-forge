import * as THREE from 'three';
import {triangleRangeCount} from './triangle-count';
/** Scene-side triangle census, not GPU timing or exact draw submission. */
export function triangleInventory(root:THREE.Object3D|undefined):number{
 let total=0;
 root?.traverseVisible(object=>{
  if(!(object instanceof THREE.Mesh))return;
  const geo=object.geometry;
  const count=geo.index?.count??geo.attributes.position?.count??0;
  const instances=object instanceof THREE.InstancedMesh?object.count:1;
  const materials=object.material;
  if(Array.isArray(materials)){
   total+=triangleRangeCount(count,geo.drawRange.start,geo.drawRange.count,instances,geo.groups.map(g=>({start:g.start,count:g.count,visible:!!materials[g.materialIndex??0]?.visible})));
  }else if(materials.visible)total+=triangleRangeCount(count,geo.drawRange.start,geo.drawRange.count,instances);
 });
 return total;
}
