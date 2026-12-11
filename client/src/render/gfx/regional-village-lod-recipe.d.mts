import type { RegionArt,V3 } from './regional-art-builder';
import type { VillageBuilding } from './regional-village-buildings';
export type RegionalLodPart={shape:'box'|'gable';key:'wood'|'edge'|'stone'|'roof';p:V3;size:V3};
export function regionalLodRecipe(kind:VillageBuilding,region:RegionArt,detail:'mid'|'far',w:number,d:number):RegionalLodPart[];
