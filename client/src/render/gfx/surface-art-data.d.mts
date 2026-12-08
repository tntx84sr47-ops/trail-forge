export type SurfaceKind='timber'|'stone'|'plaster'|'iron'|'cloth'|'leather'|'slate'|'thatch';
export interface SurfaceSpec {base:number[];rough:number;metal:number;wet:number;relief:number;decay:number[]}
export const MATERIALS:Record<SurfaceKind,SurfaceSpec>;
export function bakeSurface(kind:SurfaceKind,size?:number,seed?:number,age?:number):{albedo:Uint8Array;normal:Uint8Array;orm:Uint8Array;size:number};
export function weatherResponse(kind:SurfaceKind,wet:number,exposure?:number):{roughness:number;brightness:number;normalStrength:number};
