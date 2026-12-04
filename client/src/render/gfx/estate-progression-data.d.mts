export type EstateKind = 'tent'|'cottage'|'homestead'|'manor'|'estate'|'market';
export type EstateRegion = 'lake'|'forest'|'meadow'|'ridge'|'lighthouse';
export interface EstateMeshData {position:number[];color:number[];triangles:number;bounds:{min:number[];max:number[]};nominal:{width:number;depth:number;height:number};entrance:{x:number;y:number;z:number}}
export function estateMesh(kind:EstateKind,region:EstateRegion,variant?:0|1|2):EstateMeshData;
export function testEstate():{checks:number;models:number;min:number;max:number};
