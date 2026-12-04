export interface BatchPart {vertices:number;indices:number;stride:number;indexBytes:number}
export type BatchPlan={ok:false;reason:string}|{ok:true;mode:'indexed'|'flat';vertices:number;indices:number;triangles:number;indexBytes:number;sourceBytes:number;mergedBytes:number;flatBytes:number;temporaryBytes:number};
export function planIndexedBatch(parts:BatchPart[],budget?:number):BatchPlan;
export function testBatchBudget():{checks:number;sample:BatchPlan};
