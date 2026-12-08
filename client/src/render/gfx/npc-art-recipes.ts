import { defaultAppearance, PALETTES, sanitizeAppearance, type Appearance } from '@shared/appearance.ts';
import { sanitizeHeroLook, type HeroLook } from '@shared/hero-look.ts';

export type NpcWardrobe = 'lake_elder'|'wood_elder'|'horse_elder'|'mine_elder'|'coast_elder'|'keeper'|'captain'|'fisher'|'woodcutter'|'farmer'|'horsekeeper'|'miner'|'sailor'|'merchant'|'market'|'smith'|'herbalist'|'child';
export interface NpcArtRecipe {
 nameRu:string; nameEn:string; face:number; eyes:number; hair:number;
 height:number; build:number; freckles:boolean; wardrobe:NpcWardrobe;
 accent:number; top:number; pants:number; shoes:number;
 posture:'elder'|'steady'|'open'|'reserved'|'child';
}
const R=(nameRu:string,nameEn:string,face:number,eyes:number,hair:number,height:number,build:number,freckles:boolean,wardrobe:NpcWardrobe,accent:number,top:number,pants:number,shoes:number,posture:NpcArtRecipe['posture']):NpcArtRecipe=>({nameRu,nameEn,face,eyes,hair,height,build,freckles,wardrobe,accent,top,pants,shoes,posture});
/** Existing NPC IDs only. Names of the five elders match STORY-CONTENT.md.
 * Resident role labels are not new proper names or story canon. */
export const NPC_ART:Readonly<Record<string,NpcArtRecipe>>=Object.freeze({
 elder_lakeside:R('Марта','Marta',3,3,3,.34,.47,false,'lake_elder',3,4,0,0,'elder'),
 elder_forest:R('Савелий','Saveliy',1,3,2,.47,.66,false,'wood_elder',9,7,3,0,'elder'),
 elder_meadow:R('Грета','Greta',5,2,7,.65,.56,true,'horse_elder',1,5,3,1,'steady'),
 elder_ridge:R('Борис','Boris',0,4,0,.52,.83,false,'mine_elder',9,7,5,0,'steady'),
 elder_coast:R('Роза','Rosa',4,1,3,.56,.4,false,'coast_elder',4,4,2,1,'open'),
 keeper_iva:R('Ива','Iva',5,3,2,.58,.32,false,'keeper',7,4,0,3,'reserved'),
 captain_soot_npc:R('Капитан Сут','Captain Soot',1,4,6,.72,.55,false,'captain',0,7,3,1,'reserved'),
 resident_fisher:R('Рыбак','Fisher',2,1,0,.43,.51,false,'fisher',3,5,2,1,'steady'),
 resident_lumberjack:R('Лесоруб','Woodcutter',0,4,0,.83,.89,true,'woodcutter',0,7,3,0,'steady'),
 resident_farmer:R('Фермер','Farmer',3,4,7,.53,.53,true,'farmer',1,4,3,0,'open'),
 resident_horsekeeper:R('Конюх','Horsekeeper',1,2,6,.69,.46,false,'horsekeeper',9,5,3,1,'open'),
 resident_miner:R('Шахтёр','Miner',0,0,1,.31,.93,false,'miner',9,7,5,0,'steady'),
 resident_sailor:R('Моряк','Sailor',2,1,8,.62,.57,false,'sailor',4,4,2,0,'open'),
 resident_trader:R('Торговка','Trader',4,4,8,.49,.42,false,'merchant',0,5,0,1,'open'),
 resident_marketman:R('Торговец','Market trader',1,0,8,.57,.65,false,'market',1,4,2,0,'open'),
 resident_smith:R('Кузнец','Smith',0,3,1,.63,.97,false,'smith',9,5,3,0,'steady'),
 resident_herbalist:R('Травница','Herbalist',5,2,3,.4,.32,true,'herbalist',2,4,0,0,'reserved'),
 resident_child_girl:R('Девочка','Girl',4,2,7,.25,.28,true,'child',1,3,0,0,'child'),
 resident_child_boy:R('Мальчик','Boy',2,4,5,.27,.3,true,'child',2,3,0,0,'child'),
});
function nearestHex(hex:string,palette:readonly string[]):number{
 const rgb=(s:string)=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
 const a=rgb(hex);let best=0,score=Infinity;
 for(let i=0;i<palette.length;i++){const b=rgb(palette[i]!);const d=a.reduce((n,v,j)=>n+(v-b[j]!)**2,0);if(d<score){best=i;score=d;}}
 return best;
}
/** Construction-time appearance uses existing pre-bake anchors and current wire limits.
 * Preserve profile skin/hair colour, gender and explicit overrides. No network data.
 * Keep hats/backpacks at zero: authoritative equipment or costume detail owns them.
 */
export function npcArtLook(id:string,base:Partial<HeroLook>,overrides?:Partial<HeroLook>):{look:HeroLook;appearance:Appearance;recipe:NpcArtRecipe}|undefined{
 const recipe=NPC_ART[id];if(!recipe)return undefined;
 const look=sanitizeHeroLook({...base,height:recipe.height,build:recipe.build,...overrides});
 const legacyHair=['short','buzz','long','bun','bald'].indexOf(look.hairStyle);
 const hairStyle=overrides?.hairStyle!==undefined?Math.max(0,legacyHair):recipe.hair;
 // Legacy base cut needs to agree with appearance for indices 0–4.
 if(hairStyle<5)look.hairStyle=(['short','buzz','long','bun','bald'] as const)[hairStyle]!;
 const beard=['none','stubble','short','full'].indexOf(look.beard);
 const appearance=sanitizeAppearance({...defaultAppearance(recipe.posture==='child'?'child':'adult'),skin:look.skin,face:recipe.face,eyes:recipe.eyes,
   hairStyle,hairColor:nearestHex(look.hairColor,PALETTES.hairColor),beard,freckles:Number(recipe.freckles),hat:0,backpack:0,
   accent:recipe.accent,top:recipe.top,pants:recipe.pants,shoes:recipe.shoes,cast:0});
 return {look,appearance,recipe};
}
