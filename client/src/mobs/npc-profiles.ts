import type {HeroLook} from '../../../shared/hero-look';
export const NPC_IDS=['elder_lakeside','elder_forest','elder_meadow','elder_ridge','elder_coast','keeper_iva','captain_soot_npc','resident_fisher','resident_lumberjack','resident_farmer','resident_horsekeeper','resident_miner','resident_sailor','resident_trader','resident_marketman','resident_smith','resident_herbalist','resident_child_girl','resident_child_boy'] as const;
export type NpcId=typeof NPC_IDS[number];
export interface NpcProfile{id:NpcId;look:Partial<HeroLook>;scale:number;portrait:string;spirit:boolean;role:string;}
const specs:readonly [NpcId,string,HeroLook['gender'],HeroLook['hairStyle'],string,HeroLook['beard'],string,string,number,number][]=[
 ['elder_lakeside','elder','female','bun','#b7ada0','none','#586c76','#59493f',1,1],['elder_forest','elder','male','long','#b5b0a2','full','#657749','#5d4a32',.94,1],['elder_meadow','elder','female','long','#c4bfb1','none','#8a8c50','#6e5144',.94,1],['elder_ridge','elder','male','long','#aea69a','full','#706354','#504b42',1,1],['elder_coast','elder','female','bun','#bcb4a6','none','#63798c','#6b5842',.94,2],['keeper_iva','keeper','female','long','#d6d3ec','none','#a7a9d2','#b3acd2',1,0],['captain_soot_npc','redeemed','male','long','#382c22','short','#4a6b8d','#4c3e36',1,2],['resident_fisher','fisher','male','short','#52422f','full','#71818a','#635747',1,2],['resident_lumberjack','lumberjack','male','short','#8f5733','full','#9a573c','#504735',1,2],['resident_farmer','farmer','female','long','#775036','none','#879953','#756243',1,1],['resident_horsekeeper','horsekeeper','male','long','#513b2c','stubble','#a77a4c','#594732',1,2],['resident_miner','miner','male','short','#493b2d','full','#7b7263','#47423a',1,3],['resident_sailor','sailor','male','short','#aaa196','full','#5a7285','#665c49',1,2],['resident_trader','trader','female','long','#593c2b','none','#a95b4f','#6c4939',1,3],['resident_marketman','trader','male','short','#4a3528','short','#a78554','#5c4737',1,3],['resident_smith','smith','male','short','#a89c90','full','#766451','#53463d',1,2],['resident_herbalist','herbalist','female','bun','#755235','none','#68824b','#594a38',1,1],['resident_child_girl','child','female','long','#9b6d39','none','#e0ba64','#79905a',.66,1],['resident_child_boy','child','male','short','#775034','none','#a96c49','#657449',.68,2]];
// Individual silhouettes, authored per identity rather than a single body per profession.
// Keep existing root scales and the shared rig contract: children still require dedicated age anatomy.
const proportions: Record<NpcId, readonly [height: number, build: number]> = {
  elder_lakeside: [.42,.39], elder_forest: [.31,.46], elder_meadow: [.37,.57],
  elder_ridge: [.48,.63], elder_coast: [.28,.34], keeper_iva: [.50,.45],
  captain_soot_npc: [.71,.69], resident_fisher: [.55,.60], resident_lumberjack: [.83,.85],
  resident_farmer: [.44,.64], resident_horsekeeper: [.74,.54], resident_miner: [.36,.86],
  resident_sailor: [.61,.49], resident_trader: [.51,.36], resident_marketman: [.46,.72],
  resident_smith: [.66,.91], resident_herbalist: [.57,.28],
  resident_child_girl: [.50,.30], resident_child_boy: [.50,.35],
};
export const NPC_PROFILES:NpcProfile[]=specs.map(([id,role,gender,hairStyle,hairColor,beard,topColor,bottomColor,scale,skin])=>({id,role,scale,spirit:id==='keeper_iva',portrait:`assets/painted/set9/portraits/${id}.webp`,look:{gender,hairStyle,hairColor,beard,top:'long',topColor,bottom:'cargo',bottomColor,shoes:'boots',shoeColor:'#483a2e',skin,height:proportions[id][0],build:proportions[id][1]}}));
export function npcProfile(id:string):NpcProfile|undefined{return NPC_PROFILES.find(p=>p.id===id);}
