import { HORSE_GEAR, GEAR_SLOTS, gearForLegacy, type GearSlot, type WornGear } from '../../../../shared/horse-gear.ts';
export type TackSet='work'|'trail'|'parade';
export type TackDetail='near'|'mid';
export interface TackArtPiece {id:string;slot:GearSlot;set:TackSet;grade:number;wear:number}
export const TACK_ART_IDS=Object.keys(HORSE_GEAR);
/** Only actual equipped rows, not belongings in inventory; old item mapping
 * goes through shared canonical definitions. No changes to stats or ownership. */
export function tackArtPieces(worn:Partial<Record<GearSlot,WornGear>>,tamed:boolean,adult:boolean):TackArtPiece[]{
 if(!tamed||!adult)return [];
 const out:TackArtPiece[]=[];
 for(const slot of GEAR_SLOTS){
   const row=worn[slot];if(!row)continue;
   const id=HORSE_GEAR[row.id]?row.id:gearForLegacy(row.id);
   const def=id&&HORSE_GEAR[id];if(!def||def.slot!==slot)continue;
   const grade=Number.isFinite(row.grade)?Math.min(4,Math.max(0,Math.floor(row.grade!))):0;
   const condition=Number.isFinite(row.max)&&row.max!>0&&Number.isFinite(row.cond)?Math.max(0,Math.min(1,row.cond!/row.max!)):1;
   // Quantized colour states prevent re-baking every metre of wear.
   const wear=condition===0?3:condition<.25?2:condition<.65?1:0;
   out.push({id:def.id,slot,set:def.set,grade,wear});
 }
 return out;
}
export function tackArtKey(pieces:readonly TackArtPiece[],detail:TackDetail){return JSON.stringify([detail,...pieces.map(p=>[p.id,p.grade,p.wear])]);}
export function tackDetail(distance:number,pressure:number,batterySaver:boolean):TackDetail|undefined{
 if(!Number.isFinite(distance)||distance<0||pressure>=2)return undefined;
 if(distance<12&&!batterySaver&&pressure===0)return 'near';
 if(distance<22&&!batterySaver&&pressure===0)return 'mid';
 return undefined;
}
