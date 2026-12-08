export type Species='oak'|'pine'|'birch'|'cypress'|'palm';
export type TreeAge='young'|'mature'|'ancient';
export type TreeDetail='near'|'far';
export type V3=[number,number,number];
export interface TreeBlueprint {species:Species;age:TreeAge;detail:TreeDetail;height:number;bark:{a:V3;b:V3;r0:number;r1:number}[];crowns:{at:V3;size:V3;color:number}[];leaves:{a:V3;b:V3;c:V3;width:number;color:number}[];palette:{bark:number;leaf:number[]}}
export const SPEC:Record<Species,{height:number;radius:number;spread:number;branches:number;root:number;bark:number;leaf:number[];kind:string}>;
export function treeBlueprint(species:Species,age?:TreeAge,seed?:number,detail?:TreeDetail):TreeBlueprint;
