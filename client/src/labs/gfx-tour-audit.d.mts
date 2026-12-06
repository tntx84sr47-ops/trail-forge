export interface GfxFrameSample {progress:number;ms:number;calls:number;triangles:number}
export interface GfxQuarter {quarter:number;frames:number;p95Ms:number|null;maxCalls:number|null}
export interface GfxTourSummary {key:string;frames:number;p95Ms:number;maxFrameMs:number;hitches250:number;complete:boolean;maxCalls:number;maxTriangles:number;bins:GfxQuarter[]}
export function gfxTourSummary(key:string,samples:readonly GfxFrameSample[]): GfxTourSummary|null;
export function gfxTourCompare(before:GfxTourSummary|null,after:GfxTourSummary|null): {key:string;beforeFrames:number;afterFrames:number;p95DeltaMs:number;callsDelta:number;trianglesDelta:number}|null;
