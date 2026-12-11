export interface Sample {
  build:string; quality:string; map:string; seed:number; worldV:number;
  roots:Record<'lake'|'grass'|'reeds'|'trees',string>; forestReady:boolean;
  gl:unknown; scene:unknown; info:unknown; drawCalls:number; triangles:number;
  watched?:number; remaining?:number;
  events?:Array<{kind:string;owner:string;count:number}>;
  missing?:Array<{kind:string;owner:string;count:number}>;
  sharedDisposed?:Array<{kind:string;owner:string;count:number}>;
}
export function lifecycleProbe(input:{action:'sample'|'arm'|'collect';expectedQuality?:string}):Sample;
