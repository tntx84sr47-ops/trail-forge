/** Candidate visual upgrade slots, not an authoritative item or stats catalogue.
 * Tier means equipment technology (1–5), not output quality grade (0–4).
 * No new build/recipe IDs until ITEMS + WORLD approve and persist the mapping. */
export const WORKSHOP_ATTACHMENTS=['vise','tool_rack','loom','leather_frame','grindstone','anvil'] as const;
export type WorkshopAttachment=typeof WORKSHOP_ATTACHMENTS[number];
export type AttachmentTier=1|2|3|4|5;
export interface WorkshopAttachmentView{kind:WorkshopAttachment;tier:AttachmentTier;condition:number}
export interface AttachmentBox{x:number;y:number;z:number;w:number;h:number;d:number;color:string}
const wood='#8a6845',dark='#58412e',metal='#777e7b',fine='#a5aba5',cloth='#b6a488';
/** Dimensions are game-local art units only. This data is also the reference
 * for the offline geometry preview. Centre of tabletop stays clear. */
export function attachmentBoxes(kind:WorkshopAttachment,tier:AttachmentTier,benchWidth:number,benchHeight:number,benchDepth:number):AttachmentBox[]{
 const w=benchWidth,h=benchHeight,d=benchDepth,t=Math.max(1,Math.min(5,Math.trunc(tier))),y=h*.5;
 const a:AttachmentBox[]=[];
 const box=(x:number,Y:number,z:number,W:number,H:number,D:number,color:string)=>a.push({x,y:Y,z,w:W,h:H,d:D,color});
 const trim=t>=4?fine:metal;
 switch(kind){
 case 'vise':
   box(w*.36,y+.035,d*.25,.20,.07,.20,dark);
   box(w*.36,y+.09,d*.25,.16,.08,.16,trim);
   if(t>=2)box(w*.36,y+.145,d*.25,.19,.035,.17,trim);
   if(t>=3)box(w*.36,y+.06,d*.37,.24,.035,.035,metal);
   break;
 case 'tool_rack':
   box(0,y+.12,-d*.40,w*.68,.24,.045,wood);
   for(let i=0;i<t+1;i++)box((i-t/2)*w*.10,y+.13,-d*.36,.028,.15,.033,i%2?trim:dark);
   break;
 case 'loom':
   for(const s of [-1,1])box(-w*.30+s*.12,y+.18,-d*.22,.035,.34,.055,wood);
   box(-w*.30,y+.33,-d*.22,.27,.045,.055,dark);
   box(-w*.30,y+.15,-d*.22,.20,.21,.026,cloth);
   if(t>=3)box(-w*.30,y+.07,-d*.22,.25,.045,.09,trim);
   break;
 case 'leather_frame':
   for(const s of [-1,1])box(-w*.30+s*.13,y+.16,-d*.22,.035,.30,.045,wood);
   box(-w*.30,y+.30,-d*.22,.29,.035,.045,dark);
   box(-w*.30,y+.16,-d*.22,.22,.20,.02,'#9c7451');
   if(t>=3)box(-w*.30,y+.04,-d*.22,.29,.035,.08,trim);
   break;
 case 'grindstone':
   box(w*.31,y+.035,-d*.22,.23,.07,.21,dark);
   box(w*.31,y+.14,-d*.22,.17,.16,.09,'#98968b');
   if(t>=3)box(w*.31,y+.09,-d*.22,.24,.03,.12,trim);
   break;
 case 'anvil':
   box(-w*.30,y+.05,d*.13,.23,.10,.20,wood);
   box(-w*.30,y+.14,d*.13,.17,.12,.14,metal);
   box(-w*.30,y+.22,d*.13,.29,.065,.16,trim);
   if(t>=3)box(-w*.30,y+.095,d*.13,.22,.035,.18,dark);
   break;
 }
 // Top tier finish: small reinforcing plates, not glowing rarity markers.
 if(t>=4&&a.length){const p=a[0]!;box(p.x,p.y+p.h*.5+.008,p.z,p.w*.7,.016,p.d*.7,trim);}
 return a;
}
/** Distinct installation channels; no stacking duplicates to manufacture bonuses.
 * ITEMS should validate allowed equipment, slot count and unlocks. */
export function attachmentSlot(kind:WorkshopAttachment):'front'|'back'|'left'|'right'{
 return kind==='vise'?'front':kind==='tool_rack'?'back':kind==='grindstone'?'right':'left';
}
