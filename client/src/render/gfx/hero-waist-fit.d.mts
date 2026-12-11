export const WAIST: Readonly<{shirtBottom:number;trouserTop:number;beltBottom:number;beltTop:number}>;
export function waistRadii(build:number): {x:number;z:number};
export function tuckedFoldMask(y:number): number;
export function waistRings(build:number): {shirt:[number,number,number][];trousers:[number,number,number][];belt:[number,number,number][]};
