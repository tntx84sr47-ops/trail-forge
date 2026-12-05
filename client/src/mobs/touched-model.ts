/** G7-B: the uncorrupted animal geometry is the source of truth. No G5 body fallback.
 * The snapshot has no separate raven, pike or eel model; those use its bird/fish geometry.
 * Species adjustments are only affine/bending transforms of that geometry. */
export const TOUCHED = {
 touched_wolf: 'wolf', touched_boar: 'boar', touched_raven: 'bird',
 touched_raccoon: 'raccoon', touched_pike: 'fish', touched_gator: 'alligator', touched_eel: 'fish',
} as const;
export type TouchedId=keyof typeof TOUCHED;
export type XYZ=[number,number,number];
export function isTouched(id:string):id is TouchedId{return Object.prototype.hasOwnProperty.call(TOUCHED,id);}
export function faunaPoint(id:TouchedId,x:number,y:number,z:number):XYZ{
 if(id==='touched_pike')return [x*1.28,y,z*.85];
 if(id==='touched_eel')return [x*2.18,y*.88,z*.67+.047*Math.sin((x+.13)*9)];
 return [x,y,z];
}
/** Local positions in the existing +X-forward fauna factory, before its root scale. */
export function faunaEyes(id:TouchedId):XYZ[]{
 if(id==='touched_gator')return [[.72,.38,.14],[.72,.38,-.14]]; // actual eyes already in source mesh
 if(id==='touched_raven')return [[.13,.91,.163],[.13,.91,-.163]];
 if(id==='touched_pike'||id==='touched_eel')return [[.204,.286,.094],[.204,.286,-.094]];
 // Match createAnimalMesh mammal eye sockets (+X forward, before root 1.35 scale).
 const s=id==='touched_wolf'?1:id==='touched_boar'?.95:.85;
 const L=id==='touched_wolf'?1.1:id==='touched_boar'?1.05:.9;
 const T=id==='touched_wolf'?1:id==='touched_boar'?.85:.85;
 return [[.7*s*L,1.16*s*T,.09*s],[.7*s*L,1.16*s*T,-.09*s]];
}
export function touchedHeight(id:TouchedId,h:number):number{return h*(id==='touched_eel'?.65:1);}
