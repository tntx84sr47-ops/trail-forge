export type CivicType='sawmill'|'forge'|'warehouse'|'waterworks'|'aqueduct'|'bridge'|'port'|'researchHall';
export type CivicStage='foundation'|'frame'|'walls'|'roof'|'done';
export type CivicRegion='lake'|'forest'|'meadow'|'ridge'|'lighthouse';
export interface CivicData {position:number[];color:number[];triangles:number;parts:{name:string;firstTriangle:number;triangles:number}[];anchors:{id:string;x:number;y:number;z:number}[];bounds:{min:number[];max:number[]};footprint:{width:number;depth:number};type:CivicType;tier:1|2|3;stage:CivicStage;region:CivicRegion}
export function buildCivic(type:CivicType,tier?:1|2|3,stage?:CivicStage,region?:CivicRegion):CivicData;
export function testCivic():{count:number;checks:number;min:number;max:number};
