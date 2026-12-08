export type InteriorKind='bed'|'chest'|'table'|'bench'|'shelf'|'hearth'|'rug'|'stool'|'barrel'|'sack'|'counter'|'anvil'|'forge'|'toolrack'|'woodpile'|'millstone'|'hopper'|'flour'|'trough'|'hay'|'saddlerack'|'bucket'|'basket'|'lantern'|'pot'|'mug'|'bottle'|'book'|'cloth'|'crate'|'pitcher'|'boots'|'broom'|'bread'|'plate'|'candle';
export type RoomKind='house'|'tavern'|'forge'|'mill'|'stable';
export type InteriorQuality='low'|'medium'|'high'|'ultra';
export interface InteriorPoint {id:string;kind:InteriorKind;x:number;y:number;z:number;yaw:number;decor:boolean}
export const SPECS:Record<InteriorKind,[number,number,number]>;
export const ROOMS:Record<RoomKind,{size:[number,number];primary:readonly (readonly [InteriorKind,number,number,number?])[]}>;
export const DETAILS:Partial<Record<InteriorKind,readonly (readonly [InteriorKind,number,number,number])[]>>;
export function layout(room:RoomKind,quality?:InteriorQuality):InteriorPoint[];
export function layoutIssues(room:RoomKind):string[];
