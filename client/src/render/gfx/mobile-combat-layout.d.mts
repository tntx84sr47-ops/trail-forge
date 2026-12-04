export interface Rect {x:number;y:number;w:number;h:number}
export type CombatId='action'|'fire'|'aim'|'jump'|'crouch'|'party';
export interface CombatLayoutInput {viewport:Rect;insets?:Partial<Record<'left'|'right'|'top'|'bottom',number>>;leftHand?:boolean;buttons:{id:CombatId;size:number;preferred?:{x:number;y:number}}[];reserved:Rect[]}
export type CombatLayoutResult={ok:true;safe:Rect;zone:Rect;buttons:(Rect&{id:CombatId})[];factor:number;attempts:number}|{ok:false;reason:string;safe?:Rect;zone?:Rect;attempts?:number};
export function layoutCombat(input:CombatLayoutInput):CombatLayoutResult;
export function testLayout():{cases:number;checks:number;maxAttempts:number};
