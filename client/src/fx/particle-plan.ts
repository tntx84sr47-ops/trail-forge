/** G4 pure budget and emission contracts. Strip pool reserves 40 of the total. */
export type Quality='low'|'medium'|'high'|'ultra';
export const MAX_PARTICLES=1500;
export const STRIP_RESERVE=40;
export function particleBudget(quality:Quality,battery=false):number{return battery||quality==='low'?200:quality==='medium'?600:1500;}
export function pointBudget(quality:Quality,battery=false):number{return particleBudget(quality,battery)-STRIP_RESERVE;}
export const KINDS=['wood','dust','leaf','stone','spark','water','ring','star','smoke','fire','firefly','pollen','butterfly','rope','snow','clod','breath'] as const; // ==== COMBAT ==== SURFACE-KICK / BEAST-BREATH: snow powder, mud clods, breath steam appended LAST (shader indices of the others unchanged)
export type Kind=typeof KINDS[number];
export function gatherKind(kind:string):Kind{return kind==='tree'?'wood':kind==='fiber'?'leaf':kind==='water'?'water':kind==='scrap'||kind==='ore'||kind==='iron'?'spark':'stone';}
export function stepKind(surface:string):Kind{return surface==='water'?'water':surface==='grass'?'leaf':surface==='stone'?'stone':surface==='wood'?'wood':'dust';}
/** A half-stride crossing. Never double-spawns when phase stays constant or resets. */
export function stepBeat(previous:number,phase:number):boolean{return Number.isFinite(previous)&&Number.isFinite(phase)&&phase>=previous&&Math.floor(phase/Math.PI+1e-9)>Math.floor(previous/Math.PI+1e-9);}
export function lifeVisible(born:number,life:number,now:number):boolean{return life>0&&now>=born&&now-born<life;}
