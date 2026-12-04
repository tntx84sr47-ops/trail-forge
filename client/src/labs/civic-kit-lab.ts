import * as THREE from 'three';
import { createCivicVisual, type CivicVisual } from '../render/gfx/civic-kit';
import type { CivicType, CivicStage, CivicRegion } from '../render/gfx/civic-kit-data.mjs';

const TYPES: CivicType[] = ['sawmill','forge','warehouse','waterworks','aqueduct','bridge','port','researchHall'];
const STAGES: CivicStage[] = ['foundation','frame','walls','roof','done'];
export interface CivicKitLab {
  group: THREE.Group;
  stats: {type:CivicType;stage:CivicStage;tier:1|2|3;triangles:number;x:number;z:number}[];
  dispose(): void;
}
/** Gallery only: caller owns camera, lights, terrain and label rendering. No changes to game state. */
export function createCivicKitLab(region: CivicRegion = 'lake', tier: 1|2|3 = 2, staged = false): CivicKitLab {
  const group = new THREE.Group();
  group.name = 'civic-kit-lab';
  const visuals: CivicVisual[] = [];
  const stats: CivicKitLab['stats'] = [];
  const cols = staged ? STAGES.length : 2;
  const rows = staged ? TYPES.length : Math.ceil(TYPES.length/cols);
  for (let row=0;row<rows;row++) {
    for(let col=0;col<cols;col++){
      const type = staged ? TYPES[row] : TYPES[row*cols+col];
      if(!type)continue;
      const stage = staged ? STAGES[col]! : 'done';
      const v = createCivicVisual(type,tier,stage,region);
      const x = (col-(cols-1)/2)*34;
      const z = (row-(rows-1)/2)*20;
      v.mesh.position.set(x,0,z);
      group.add(v.mesh);
      visuals.push(v);
      stats.push({type,stage,tier,triangles:v.data.triangles,x,z});
    }
  }
  let disposed=false;
  return {group,stats,dispose(){if(disposed)return;disposed=true;for(const v of visuals)v.dispose();group.removeFromParent();}};
}
