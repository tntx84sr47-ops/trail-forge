import {frontierBossArt} from './art-d-models';
import {captainArt} from './art-c-models';
import {deerArt,queenArt} from './art-a-models';
import type {Part,Shape} from './recipes';
import {keeperRecipe,type KeeperMesh} from './keeper-models';
export const BOSS_IDS=['boss_il','boss_tinnik','boss_breakwood','boss_thorn_queen','boss_murk_guardian','boss_artel_golem','boss_python_king','boss_hermit_crab','boss_captain_soot','boss_soot_murk','boss_dark_deer','boss_squall','boss_white_elk','boss_mirror_keeper','boss_lost_lights_turtle'] as const;
export type BossId=typeof BOSS_IDS[number];export type Phase=1|2|3;
export interface BossPart extends Part{socket?:string;phase?:Phase;phaseEnd?:Phase;mesh?:KeeperMesh;pivot?:[number,number,number];surface?:3|5;}
export interface Attack{ id:string;shape:'circle'|'cone'|'strip';radius:number;length:number;angle:number; provisional:true;}
const dark='#36284f',violet='#7b5fd1',lunar='#e4d6ff',rust='#a65436',wood='#825436',stone='#776f72',gold='#e3c183';
export function phaseFor(hp01:number):Phase{return hp01<=.33?3:hp01<=.66?2:1;}
export function bossRecipe(id:BossId){
 if(id==='boss_mirror_keeper'||id==='boss_lost_lights_turtle')return keeperRecipe(id);
 const parts:BossPart[]=[];const sockets:Record<string,[number,number,number]>={};let height=3;let attacks:string[]=[];
 const p=(shape:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,limb=0,glow=0,rx=0,rz=0,socket?:string,phase?:Phase,mode=0)=>{parts.push({shape,x,y,z,w,h,d,color,limb,glow,rx,rz,socket,phase,mode});if(socket)sockets[socket]=[x,y,z];};
 const eye=(x:number,y:number,z:number)=>{p('oval',-x,y,z,.2,.17,.1,lunar,6,1,0,0,'eye_l');p('oval',x,y,z,.2,.17,.1,lunar,6,1,0,0,'eye_r');};
 const quad=(w:number,h:number,len:number,c:string)=>{p('oval',0,h*.78,0,w,h*.61,len,c);p('oval',0,h*1.05,len*.45,w*.65,h*.47,w*.7,c,6);for(const x of [-w*.33,w*.33])for(const z of [-len*.32,len*.32])p('oval',x,h*.3,z,w*.19,h*.6,w*.23,c,(x>0)===(z>0)?1:2);eye(w*.18,h*1.15,len*.45+w*.29);height=h*1.5;};
 switch(id){
 case 'boss_il':height=1.9; p('oval',0,.9,0,1.8,1.55,4.4,'#4d7277');p('oval',0,.8,1.85,1.75,.95,1.2,'#819897',6);eye(.62,1.35,2.12);for(const x of [-1,1]){p('cone',x*.95,.8,-1.95,1.2,1.3,.2,'#38595e',5,0,0,x*.7);p('box',x*.86,.8,.65,.12,1.45,1.8,'#b99b64',0,0,0,0,x<0?'net_l':'net_r');p('cone',x*.62,.55,2.15,.09,.95,.1,'#d5c6a1',6,0,1.2,x*.55);}p('cone',0,1.72,-.45,.2,.9,1.25,stone,0,0,0,0,undefined,2);p('oval',0,.95,-2.3,1.6,.35,.45,lunar,5,1,0,0,undefined,3);attacks=['tail_splash','water_charge','boat_bump'];break;
 case 'boss_tinnik':case 'boss_murk_guardian':case 'boss_artel_golem':{const mud=id==='boss_tinnik',golem=id==='boss_artel_golem',c=mud?'#665b47':golem?rust:dark; height=4.2;p('box',0,2.2,0,1.9,1.8,1.05,c);p('oval',0,3.55,.08,1.05,.9,.86,mud?'#928768':stone,6);eye(.25,3.62,.49);for(const x of [-1,1]){p('box',x*1.2,2.3,0,.9,1.5,.9,c,x<0?3:4);p('box',x*.53,.7,0,.8,1.4,.85,c,x<0?1:2);p('cone',x*1.05,3.28,0,.8,.8,.8,golem?'#8e8273':violet,0,0,0,0,undefined,2);}if(golem){for(let i=0;i<3;i++)p('cone',(i-1)*.55,2.6,-.65,.4,.8,.4,lunar,0,1,0,0,'core_'+(i+1));p('cone',1.25,1.62,.34,.65,1.2,.65,'#a79b82',4,0,1.5);p('box',0,2.3,.62,1.55,.6,.25,'#b07851',0,0,0,0,undefined,3);}else if(mud){for(let i=0;i<5;i++)p('oval',(i-2)*.5,.24,.35,.7,.35,.65,'#73684e',7,0,0,0,undefined,3);}else{p('oval',0,2.6,.59,.65,.75,.25,violet,0,1);p('cone',0,4.25,.04,1.2,.8,1.1,lunar,6,1,0,0,undefined,3);}attacks=mud?['mud_slam','mud_wave','sink']:golem?['drill_sweep','rock_shower','core_pulse']:['heavy_step','mist_wave','guardian_slam'];break;}
 case 'boss_breakwood':quad(1.3,1.75,2.65,wood);for(const x of [-.7,.7]){p('cone',x,1.5,1.5,.3,.8,.35,gold,6,0,1.2);p('box',x,1.35,-.3,.3,.85,1.1,'#4d412c',0,0,0,0,undefined,2);}p('cone',0,2.45,-.4,.7,1.1,.7,'#718447',0,0,0,0,undefined,3);attacks=['charge','wood_slam','stomp'];break;
 case 'boss_thorn_queen':height=3.7;p('oval',0,1.7,0,1.05,2.4,1.0,'#476747');p('oval',0,3.0,.12,1.1,.8,.9,'#8f5b77',6);eye(.25,3.14,.5);for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.sin(a)*1.12,z=Math.cos(a)*1.12;p('oval',x,1.5,z,.56,2.35,.6,'#587b45',i%2?3:4,0,.2,.3);p('oval',x,2.65,z,.76,.92,.76,'#ce86a4',0,0,0,0,'bud_'+(i+1));p('cone',x*1.4,1.12,z*1.4,.36,1.0,.36,'#927a52',0,0,0,0,undefined,2);p('oval',x*.75,3.45,z*.75,.65,.35,.65,'#f0b9b0',6,1,0,0,undefined,3);}attacks=['vine_sweep','thorn_line','spore_cloud'];break;
 case 'boss_python_king':height=2.15;for(let i=0;i<14;i++){const a=i*.46;p('oval',Math.sin(a)*1.4,.4+i*.085,Math.cos(a)*1.2,.78,.76,.94,i%2?'#5f6b4d':'#889166',5);}p('oval',0,2.15,.9,1.05,.65,1.15,'#64764e',6);eye(.34,2.35,1.37);p('cone',0,2.62,.8,.55,.7,.45,gold,6,0,0,0,undefined,2);for(const x of [-.65,.65])p('oval',x,2.2,.85,.55,.82,.22,violet,6,0,0,0,undefined,3);attacks=['coil','water_lunge','tail_sweep'];break;
 case 'boss_hermit_crab':height=2.6;p('oval',0,1.15,0,2.6,1.45,2.2,'#a46b47');p('oval',0,2.05,-.4,1.85,1.5,1.8,stone,0,0,0,0,'shell');for(const x of [-1,1]){for(const z of [-.7,0,.7])p('box',x*1.35,.5,z,.9,.24,.25,rust,x<0?1:2,0,0,x*.45);p('oval',x*1.62,1.2,1.0,1.1,.66,.9,rust,x<0?3:4);p('cone',x*1.95,1.23,1.25,.7,.65,.55,gold,x<0?3:4,0,1.2);}eye(.48,1.68,1.12);p('box',0,2.4,-.25,1.15,.6,.9,'#89765c',0,0,0,0,undefined,2);p('oval',0,2.85,-.35,1.18,.5,1.1,lunar,0,1,0,0,undefined,3);attacks=['claw_sweep','shell_spin','shell_bump'];break;
 case 'boss_captain_soot':case 'boss_soot_murk':{const murk=id==='boss_soot_murk',c=murk?dark:rust;height=2.7;p('oval',0,1.4,0,1.0,1.0,.62,c);p('oval',0,2.13,.05,.62,.63,.56,'#bd9875',6);p('oval',0,2.48,0,1.1,.24,.9,'#594039',6);p('cone',0,2.72,0,.65,.42,.6,c,6);for(const x of [-1,1]){p('box',x*.24,.55,0,.3,1.1,.36,'#493733',x<0?1:2);p('oval',x*.68,1.44,0,.33,.96,.32,c,x<0?3:4);p('box',x*.55,1.88,0,.36,.3,.52,'#8e7966',0,0,0,0,undefined,2);}p('box',.74,1.2,.23,.08,1.05,.12,'#a3a09a',4,0,0,-.3,undefined,undefined,2);p('box',0,1.63,-.38,1.22,1.48,.12,murk?violet:'#6f4539',7,0,0,0,undefined,3);eye(.12,2.2,.33);attacks=murk?['sabre_sweep','step_lunge','command']:['sabre_sweep','step_lunge','net_cast'];break;}
 case 'boss_dark_deer':case 'boss_white_elk':{const white=id==='boss_white_elk';quad(1.25,2.05,2.7,white?'#d9ceb4':dark);height=4.6;for(const x of [-1,1]){p('cone',x*.52,3.0,1.25,.3,1.45,.3,white?gold:violet,6,1,0,x*.45);for(let i=0;i<3;i++)p('cone',x*(.67+i*.23),3.25+i*.27,1.25,.18,.73,.18,lunar,6,1,0,x*.65);p('cone',x*.6,2.1,-.5,.3,.9,.3,lunar,0,1,0,0,undefined,2);p('oval',x*.68,1.8,.1,.3,.65,1.7,white?gold:violet,7,1,0,0,undefined,3);}attacks=white?['antler_sweep','stamp','bugle']:['antler_sweep','hoof_wave','moon_call'];break;}
 case 'boss_squall':height=3.5;p('oval',0,1.8,0,1.1,1.45,1.45,'#465b72');p('oval',0,2.65,.55,.95,.85,.85,'#a7afb1',6);p('cone',0,2.5,1.12,.52,.72,.5,gold,6,0,1.4);eye(.26,2.84,.92);for(const x of [-1,1]){for(let i=0;i<5;i++)p('oval',x*(1.1+i*.38),1.96-i*.1,-.1,.9,.23,1.25-i*.08,'#657b8e',x<0?3:4,0,0,x*.08);p('cone',x*1.9,2.16,-.2,.35,1.35,.3,lunar,x<0?3:4,1,0,0,undefined,2);p('oval',x*1.1,1.5,-.45,.65,.28,1.45,violet,x<0?3:4,1,0,0,undefined,3);}attacks=['wing_gust','dive','storm_ring'];break;
 }
 sockets.mouth=[0,height*.65,.7];sockets.tail=[0,height*.25,-1];sockets.weak_point=[0,height*.6,.5];
 const attackDefs:Attack[]=attacks.map((name,i)=>({id:name,shape:i===0?'cone':i===1?'strip':'circle',radius:3.5,length:6,angle:Math.PI/2,provisional:true}));
 if(id==='boss_dark_deer'||id==='boss_thorn_queen'){
  const art=id==='boss_dark_deer'?deerArt(false):queenArt();
  for(const item of art)if(item.socket&&!item.mesh)sockets[item.socket]=[item.x,item.y,item.z];
  if(id==='boss_dark_deer'){sockets.mouth=[0,3.19,2.05];sockets.tail=[0,2.15,-1.05];sockets.weak_point=[0,3.52,1.83];}
  else{sockets.mouth=[0,2.70,.46];sockets.weak_point=[0,2.94,.47];}
  return {id,height,parts:art,sockets,attacks:attackDefs};
 }
 const captain=captainArt(id);
 if(captain){for(const item of captain)if(item.socket)sockets[item.socket]=[item.x,item.y,item.z];return {id,height,parts:captain,sockets,attacks:attackDefs};}
 const frontier=frontierBossArt(id);
 if(frontier)return {id,height,parts:frontier.parts,sockets:{...sockets,...frontier.sockets},attacks:attackDefs};
 return {id,height,parts,sockets,attacks:attackDefs};
}
export function phaseParts(id:BossId,phase:Phase){return bossRecipe(id).parts.filter(p=>(!p.phase||p.phase<=phase)&&(!p.phaseEnd||p.phaseEnd>=phase));}
export function bossTriangles(id:BossId,phase:Phase){return phaseParts(id,phase).reduce((n,p)=>n+(p.mesh?p.mesh.indices.length/3:p.shape==='oval'?64:p.shape==='box'?12:16),0);}
