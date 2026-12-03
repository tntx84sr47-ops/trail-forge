/** Visual module recipes. No collision, combat, quest, building or room-generation logic. */
export const DUNGEON_IDS=['flooded_shrine','root_caves','old_mines','mangrove_maze','sunken_galleon','soot_fort','the_sink','moon_glade'] as const;
export type DungeonId=typeof DUNGEON_IDS[number];
export const LANTERN_IDS=['lake','forest','meadow','ridge','lighthouse','heart','crossroads'] as const;
export type LanternId=typeof LANTERN_IDS[number];
export const PALETTE=['#815b3c','#b79060','#4c4236','#887d6e','#b5a897','#565f63','#9e7250','#6f8052','#3f5947','#bba26e','#6e5a92','#bfa9e7','#e8c67d','#4c6575','#88704a','#d7c5ac'] as const;
export type Shape='box'|'cylinder'|'cone';
export type BuildRef='foundation'|'wall'|'door'|'window'|'roof'|'gate'|'stairs'|'crate'|'workbench'|'furnace'|'bed'|'pen'|'farm_plot'|'campfire'|'tent'|'cabin'|'cart'|'ward_cabinet';
export interface ModulePart {shape:Shape;pos:[number,number,number];size:[number,number,number];palette:number;rotation:[number,number,number];}
export interface DungeonModule {id:string;buildId:BuildRef|null;material:'wood'|'stone'|'metal';decor:boolean;landmark:boolean;parts:ModulePart[];}
export const part=(shape:Shape,x:number,y:number,z:number,w:number,h:number,d:number,palette:number,rx=0,ry=0,rz=0):ModulePart=>({shape,pos:[x,y,z],size:[w,h,d],palette,rotation:[rx,ry,rz]});
interface Theme{material:'wood'|'stone'|'metal';main:number;edge:number;detail:number;special:string[];}
const THEMES:Record<DungeonId,Theme>={
 flooded_shrine:{material:'stone',main:3,edge:4,detail:13,special:['water_basin','broken_pillar','mosaic_plate','reed_bundle']},
 root_caves:{material:'stone',main:3,edge:0,detail:7,special:['root_arch','root_bundle','glow_mushroom','stone_cluster']},
 old_mines:{material:'wood',main:0,edge:2,detail:5,special:['rail_segment','mine_cart','timber_support','rockfall']},
 mangrove_maze:{material:'wood',main:0,edge:8,detail:7,special:['root_bridge','mangrove_root','reed_screen','canoe']},
 sunken_galleon:{material:'wood',main:0,edge:2,detail:13,special:['hull_rib','mast_fragment','rope_net','cargo_barrel']},
 soot_fort:{material:'wood',main:0,edge:6,detail:5,special:['palisade','resin_barrel','lookout_frame','supply_crate']},
 the_sink:{material:'stone',main:3,edge:10,detail:11,special:['cracked_pillar','murk_cluster','collapsed_beam','rubble']},
 moon_glade:{material:'stone',main:4,edge:7,detail:12,special:['small_lantern','moon_mirror','moon_plate','flower_ring']},
};
function module(id:string,buildId:BuildRef|null,t:Theme,parts:ModulePart[],landmark=false):DungeonModule{return {id,buildId,material:t.material,decor:buildId===null&&!landmark,landmark,parts};}
function special(name:string,t:Theme):ModulePart[]{const a=t.main,b=t.edge,c=t.detail;switch(name){
 case 'water_basin':return [part('cylinder',0,.14,0,1.6,.28,1.6,a),part('cylinder',0,.29,0,1.34,.035,1.34,c)];
 case 'broken_pillar':case 'cracked_pillar':return [part('box',0,.15,0,.8,.3,.8,b),part('cylinder',0,.78,0,.55,1.25,.55,a),part('box',0,1.48,0,.65,.15,.6,b,0,0,.24)];
 case 'mosaic_plate':case 'moon_plate':return [part('cylinder',0,.06,0,1.1,.12,1.1,a),part('cylinder',0,.135,0,.72,.03,.72,c),part('cylinder',.18,.16,0,.45,.03,.45,b)];
 case 'reed_bundle':case 'reed_screen':return Array.from({length:7},(_,i)=>part('cone',(i-3)*.17,.55,Math.sin(i)*.12,.08,1.1+(i%3)*.15,.08,i%2?7:9,0,0,Math.sin(i)*.18));
 case 'root_arch':case 'root_bridge':case 'mangrove_root':return [part('cylinder',-.7,.9,0,.32,1.8,.32,a,0,0,-.23),part('cylinder',.7,.9,0,.32,1.8,.32,a,0,0,.23),part('cylinder',0,1.8,0,.32,1.7,.32,b,0,0,Math.PI/2),part('cone',-.9,.5,.2,.32,1,.32,7,0,0,-.35)];
 case 'root_bundle':case 'collapsed_beam':return Array.from({length:4},(_,i)=>part('cylinder',(i-1.5)*.27,.3+i*.1,0,.18,1.6,.18,i%2?a:b,Math.PI/2,0,i*.2));
 case 'glow_mushroom':return [part('cylinder',0,.25,0,.13,.5,.13,15),part('cone',0,.57,0,.56,.24,.56,c),part('cylinder',.38,.17,.13,.1,.34,.1,15),part('cone',.38,.41,.13,.38,.18,.38,c)];
 case 'stone_cluster':case 'rockfall':case 'rubble':case 'murk_cluster':return Array.from({length:7},(_,i)=>part('box',Math.sin(i*2.4)*.64,.16+(i%3)*.08,Math.cos(i*2.4)*.55,.36,.35+(i%3)*.12,.43,i%3===0?c:a,i*.22,i*.35,i*.12));
 case 'rail_segment':return [part('box',-.45,.11,0,.08,.1,2,5),part('box',.45,.11,0,.08,.1,2,5),...Array.from({length:5},(_,i)=>part('box',0,.04,(i-2)*.43,1.2,.12,.17,0))];
 case 'mine_cart':case 'canoe':return [part('box',0,.35,0,.95,.18,1.55,a),...[-1,1].map(x=>part('box',x*.49,.55,0,.14,.45,1.55,b,0,0,-x*.12)),...[-1,1].map(z=>part('box',0,.55,z*.76,.95,.42,.14,a,z*.22)),...(name==='mine_cart'?[-1,1].flatMap(x=>[-1,1].map(z=>part('cylinder',x*.59,.2,z*.55,.36,.12,.36,5,0,0,Math.PI/2))):[])];
 case 'timber_support':case 'lookout_frame':case 'hull_rib':return [part('box',-.78,1,0,.19,2,.22,a),part('box',.78,1,0,.19,2,.22,a),part('box',0,1.96,0,1.75,.23,.22,b),part('box',-.55,1.65,0,.12,.65,.18,b,0,0,-.66),part('box',.55,1.65,0,.12,.65,.18,b,0,0,.66)];
 case 'mast_fragment':return [part('cylinder',0,1.3,0,.27,2.6,.27,a,0,0,.16),part('cylinder',0,1.9,0,.15,1.9,.15,b,0,0,Math.PI/2)];
 case 'rope_net':return Array.from({length:6},(_,i)=>part('cylinder',(i-2.5)*.22,.7,0,.035,1.4,.035,9)).concat(Array.from({length:6},(_,i)=>part('cylinder',0,.15+i*.22,0,.035,1.25,.035,9,0,0,Math.PI/2)));
 case 'resin_barrel':case 'cargo_barrel':return [part('cylinder',0,.45,0,.68,.9,.68,a),part('cylinder',0,.2,0,.72,.08,.72,b),part('cylinder',0,.7,0,.72,.08,.72,b),part('cylinder',0,.91,0,.64,.05,.64,c)];
 case 'palisade':return Array.from({length:6},(_,i)=>[part('cylinder',(i-2.5)*.3,.95,0,.28,1.9,.28,a),part('cone',(i-2.5)*.3,2.08,0,.29,.36,.29,b)]).flat();
 case 'supply_crate':return [part('box',0,.42,0,.84,.84,.84,a),part('box',0,.42,.44,.78,.12,.06,b,0,0,.8),part('box',0,.42,.44,.78,.12,.06,b,0,0,-.8)];
 case 'small_lantern':return [part('cylinder',0,.25,0,.43,.5,.43,4),part('cone',0,.68,0,.45,.5,.45,12)];
 case 'moon_mirror':return [part('cylinder',0,.1,0,.7,.2,.7,4),part('box',0,.66,0,.12,1.1,.12,3),part('cylinder',0,1.2,0,.8,.08,.8,11,Math.PI/2)];
 case 'flower_ring':return Array.from({length:8},(_,i)=>part('cone',Math.sin(i*Math.PI/4)*.62,.12,Math.cos(i*Math.PI/4)*.62,.22,.24,.22,12,Math.PI));
 default:return [part('box',0,.25,0,.6,.5,.6,a)];}}
export function dungeonModules(id:DungeonId):DungeonModule[]{const t=THEMES[id],a=t.main,b=t.edge;return [
 module('floor','foundation',t,[part('box',0,.125,0,2,.25,2,a)]),
 module('wall','wall',t,[part('box',0,1.1,0,2,2.2,.2,a),part('box',0,.15,.13,2,.3,.08,b)]),
 module('doorway','door',t,[part('box',-.7,1.1,0,.48,2.2,.23,a),part('box',.7,1.1,0,.48,2.2,.23,a),part('box',0,2.02,0,1.4,.36,.23,b)]),
 module('corner','wall',t,[part('box',0,1.1,0,2,2.2,.2,a),part('box',.9,1.1,.9,.2,2.2,1.8,a)]),
 module('ceiling','roof',t,[part('box',0,2.3,0,2.2,.2,2.2,a)]),
 module('gate','gate',t,[part('box',-.95,1.1,0,.2,2.2,.3,b),part('box',.95,1.1,0,.2,2.2,.3,b),part('box',0,1.1,0,1.65,1.9,.16,a)]),
 module('steps','stairs',t,Array.from({length:5},(_,i)=>part('box',0,.12*(i+1),-.8+i*.4,2,.24*(i+1),.4,a))),
 module('window','window',t,[part('box',0,.18,0,2,.36,.2,a),part('box',-.8,.65,0,.4,.8,.2,b),part('box',.8,.65,0,.4,.8,.2,b),part('box',0,1.1,0,2,.2,.2,a)]),
 ...t.special.map(name=>module(name,name==='supply_crate'?'crate':name==='palisade'?'wall':name==='mine_cart'?'cart':null,t,special(name,t),name==='small_lantern'||name==='moon_plate'))];}
export function moduleTriangles(m:DungeonModule){return m.parts.reduce((n,p)=>n+(p.shape==='box'?12:p.shape==='cone'?16:32),0);}
export type LanternState='off'|'lighting'|'lit'|'murk';
export function lanternLight(state:LanternState,seconds:number){return state==='off'||state==='murk'?0:state==='lit'?1:Math.max(0,Math.min(1,seconds/3));}
export function lanternRecipe(id:LanternId):ModulePart[]{let x=LANTERN_IDS.indexOf(id);return [part('cylinder',0,.16,0,1.05,.32,1.05,3),part('box',0,.48,0,.68,.33,.68,4),part('cylinder',0,1.06,0,.36,.9,.36,4),part('cylinder',0,1.6,0,.82,.22,.82,9),part('cone',0,2.05,0,.96,.64,.96,4),...Array.from({length:x+2},(_,i)=>{let a=i*Math.PI*2/(x+2);return part(x%2?'cone':'box',Math.sin(a)*.58,1.18+(x%3)*.16,Math.cos(a)*.58,.20,.45+(x%3)*.18,.20,x%2?7:4,0,a,.12);})];}
export const PROP_IDS=['lever','moon_plate','moon_mirror','glow_mushroom','boat','canoe','rope_net','bait','trap','dart'] as const;
export type PropId=typeof PROP_IDS[number];
export function propRecipe(id:PropId):DungeonModule{const t=THEMES.moon_glade;let p:ModulePart[];switch(id){case 'lever':p=[part('box',0,.12,0,.7,.24,.65,3),part('box',0,.61,0,.12,.88,.12,0,0,0,.15),part('cylinder',-.07,1,0,.26,.15,.26,12)];break;case 'boat':case 'canoe':p=special('canoe',THEMES.mangrove_maze);break;case 'bait':p=[part('cylinder',0,.09,0,.42,.18,.42,9),part('cone',0,.22,0,.26,.21,.26,6)];break;case 'trap':p=[part('box',0,.07,0,1,.14,1,0),part('box',0,.21,0,.82,.14,.82,9),part('box',0,.5,0,.07,.8,.07,0,0,0,.25)];break;case 'dart':p=[part('cylinder',0,.17,0,.055,.34,.055,0),part('cone',0,.36,0,.1,.14,.1,5),part('box',0,.045,0,.15,.1,.02,9)];break;default:p=special(id,t);break;}return module(id,null,t,p,id==='moon_plate');}
