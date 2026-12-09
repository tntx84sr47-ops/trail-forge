export type ProofKind='skin'|'hair'|'eyes'|'brows'|'lower'|'body'|'idle'|'combined'|'waist'|'neck'|'shoulders'|'textiles'|'construction'|'folds'|'boots'|'proportions'|'neckNormals';
export const proofKinds:readonly ProofKind[];
export const proofLabels:Record<string,readonly [string,string]>;
export function proofBlocker(kind:string,s:{atlasOn:boolean;atlasStatus:string;surface:boolean;connected?:boolean;fitted?:boolean;foldAmount?:number;visualAge?:number;neckReady?:boolean;idleEligible:boolean;idleGate:number;grip:number}):string|null;
export function proofView(kind:string,previous:number):number;
export function splitViewport(width:number,height:number):{half:number;h:number;rightX:number;aspect:number};
