import * as THREE from 'three';
import {createMachineVisual} from '../render/gfx/machinery';
import type {MachineKind,MachineStatus} from '../render/gfx/machinery-data.mjs';

const kinds:MachineKind[]=['waterwheel','sawmill','forge','crane','grainmill','loom','pump','winch'];
/** MOCK visual gallery. No game state, income, production or inventory mutations. */
export function createMachineryLab(tier:1|2|3=1){
  const group=new THREE.Group();group.name='machinery-lab-MOCK';
  const views=kinds.map((kind,i)=>{
    const v=createMachineVisual(kind,tier);
    v.group.position.set((i%4-1.5)*6,0,(Math.floor(i/4)-.5)*7);group.add(v.group);return v;
  });
  let phase=0,revision=0,status:MachineStatus='running',disposed=false;
  function refresh(){for(const v of views)v.apply({status,phase,revision});}
  refresh();
  return {
    group,stats:views.map((v,i)=>({kind:kinds[i],triangles:v.triangles,meshes:v.meshCount})),
    setStatus(next:MachineStatus){if(disposed)return;status=next;revision++;refresh();},
    update(dt:number){if(disposed||!Number.isFinite(dt)||dt<=0||status!=='running')return;phase=(phase+Math.min(.1,dt)*.25)%1;revision++;refresh();},
    dispose(){if(disposed)return;disposed=true;for(const v of views)v.dispose();group.removeFromParent();}
  };
}
