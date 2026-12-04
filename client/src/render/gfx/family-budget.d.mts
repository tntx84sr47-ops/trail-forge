export type FamilyQuality='low'|'medium'|'high';
export function planFamilyPrimitive(type:string,p:Record<string,unknown>,tier?:FamilyQuality):Record<string,unknown>|null;
export function familyTriangleEstimate(type:string,p:Record<string,unknown>):number|null;
export function testFamilyBudget():{checks:number;samples:{type:string;original:number|null;medium:number|null}[]};
