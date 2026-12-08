export type HabitatRegion='meadow'|'forest'|'lake'|'ridge'|'lighthouse';
export type HabitatQuality='low'|'medium'|'high'|'ultra';
export type PlantKind='bunchgrass'|'wildflower'|'palmetto'|'fern'|'sapling'|'deadwood'|'sedge'|'cattail'|'reed'|'scrub'|'dunegrass'|'lilypad';
export interface HabitatPoint {id:string;kind:PlantKind;x:number;y:number;z:number;yaw:number;scale:number;variant:number;distance:number}
export interface HabitatSample {y:number;waterY?:number;slope?:number;blocked?:boolean}
export interface HabitatInput {seed?:number;cx:number;cz:number;region?:HabitatRegion;quality?:HabitatQuality;radius?:number;sample:(x:number,z:number)=>HabitatSample|null}
export const HABITATS:Record<HabitatRegion,readonly (readonly [PlantKind,number])[]>;
export const LIMITS:Record<HabitatQuality,number>;
export const KINDS:PlantKind[];
export function habitatRandom(seed:number,x:number,z:number,salt?:number):number;
export function habitatPatch(input:HabitatInput):HabitatPoint[];
