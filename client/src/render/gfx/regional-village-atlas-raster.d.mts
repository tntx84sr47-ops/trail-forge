import type { RegionalLodPart } from './regional-village-lod-recipe.mjs';
export function regionalAtlasView(parts:RegionalLodPart[],palette:Record<RegionalLodPart['key'],number>,axis:'front'|'side',tile?:number):{rgba:Uint8Array;bounds:[number,number,number,number]};
