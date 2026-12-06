/** Buffer allocation shared by all tiers, including Ultra. */
export const GROUND_COVER_MAX_INSTANCES: 12000;
export function groundCoverCap(tier: string): number;
export function groundCoverSamples(tier: string, distance: number, radius: number): number;
export function groundCoverCells(span: number): Generator<[number,number], void, unknown>;

export function groundCoverCacheKey(seed:number,mapId:string,worldV:number|undefined,tier:string,cx:number,cz:number,terrainRev:number|undefined|null,builds?:ReadonlyArray<{uid:string;x:number;z:number}>): string;
