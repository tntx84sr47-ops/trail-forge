import * as THREE from 'three';
import { machineGeometry, machinePose, type MachineKind, type MachineState } from './machinery-data.mjs';

export function createMachineVisual(kind:MachineKind,tier:1|2|3=1) {
  const data=machineGeometry(kind,tier);
  const group=new THREE.Group();
  group.name='machine-'+kind;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,flatShading:true});
  const parts=new Map<string,{mesh:THREE.Mesh; origin:THREE.Vector3}>();
  for(const p of data.parts){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(p.position,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(p.color,3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=p.id;mesh.position.set(...p.pivot);mesh.castShadow=false;mesh.receiveShadow=true;
    parts.set(p.id,{mesh,origin:mesh.position.clone()});group.add(mesh);
  }
  let disposed=false,lastRevision=-1,active=false;
  const scale=1+(tier-1)*.14;
  return {
    group,triangles:data.triangles,meshCount:data.parts.length,
    get active(){return active;},
    /** Presentation only. Server owns phase and revision. No local production clock. */
    apply(state:MachineState){
      if(disposed)return false;
      const pose=machinePose(kind,state);
      if(!pose.valid||state.revision<lastRevision){active=false;return false;}
      lastRevision=state.revision;active=pose.active;
      for(const [id,{mesh,origin}] of parts){
        const p=pose.parts[id]??{};
        mesh.position.set(origin.x+(p.tx??0)*scale,origin.y+(p.ty??0)*scale,origin.z+(p.tz??0)*scale);
        mesh.rotation.set(p.rx??0,p.ry??0,p.rz??0);
      }
      return true;
    },
    dispose(){if(disposed)return;disposed=true;active=false;group.removeFromParent();for(const {mesh} of parts.values())mesh.geometry.dispose();parts.clear();group.clear();material.dispose();}
  };
}
