export type ProofKind='skin'|'hair'|'eyes'|'brows'|'lower'|'body'|'idle'|'combined'|'waist'|'neck'|'shoulders'|'textiles'|'construction'|'folds'|'boots'|'proportions'|'neckNormals'|'neckColor'|'shoulderAnchor'|'shirtPattern'|'trouserFit'|'handFinish'|'bootFinish'|'trouserDQS'|'cuffFit'|'handTopology'|'neckShape'|'clavicle'|'posture'|'fullCandidate'|'upperGarment'|'upperFinish'|'upperCuffs'|'neckRoot';
export const proofKinds:readonly ProofKind[];
export const proofLabels:Record<string,readonly [string,string]>;
export function proofBlocker(kind:string,s:{atlasOn:boolean;atlasStatus:string;surface:boolean;connected?:boolean;fitted?:boolean;foldAmount?:number;visualAge?:number;neckReady?:boolean;edgeReady?:boolean;rounded?:boolean;claviclePotential?:number;postureAmount?:number;construction?:boolean;patternReady?:boolean;trousersOn?:boolean;bootsOn?:boolean;idleEligible:boolean;idleGate:number;grip:number}):string|null;
export function proofView(kind:string,previous:number):number;
export function splitViewport(width:number,height:number):{half:number;h:number;rightX:number;aspect:number};
