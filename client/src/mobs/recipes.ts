import {undergroundArt} from './art-d-models';
import {artelArt} from './art-c-models';
import {murkArt,type ArtMesh} from './art-a-models';
import {TOUCHED,isTouched} from './touched-model';
/** Original low-poly creature recipes; dimensions in metres, front is +Z. */
export const MOB_IDS = ['mist_wisp','shadow_leaper','light_eater','murk_slug','murk_guardian','murk_swarm','touched_wolf','touched_boar','touched_raven','touched_raccoon','touched_pike','touched_gator','touched_eel','cave_bat','ore_beetle','murk_mole','harvestman_spider','artel_scout','artel_thug','artel_archer','artel_arsonist','artel_drover'] as const;
export type MobId = typeof MOB_IDS[number];
export const CLIPS = ['idle','walk','run','telegraph','attack','stagger','calmed','flee','dissolve','sleep'] as const;
export type Clip = typeof CLIPS[number];
export type Mode = 'family'|'hardcore';
export type Shape = 'oval'|'box'|'cone';
// limb: 0 torso, 1/2 legs, 3/4 arms or wings, 5 tail, 6 head, 7 drift.
// mode: 0 both, 1 family, 2 hardcore. glow: emissive eye / crystal.
export interface Part { shape:Shape; x:number;y:number;z:number; w:number;h:number;d:number; color:string; limb:number; mode:number; glow:number; rx:number;rz:number; mesh?:ArtMesh; pivot?:[number,number,number]; }
export interface Recipe {height:number; parts:Part[]; sockets:Record<string,[number,number,number]>; telegraph:{shape:'circle'|'cone'|'strip';radius:number;length:number;angle:number}; swarm:boolean; reuse?:string;}
const V='#7b5fd1', D='#392851', L='#ac98ef', E='#e9dfff', R='#a45c37', B='#594132', C='#c6a681';
function part(shape:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,limb=0,mode=0,glow=0,rx=0,rz=0):Part{return {shape,x,y,z,w,h,d,color,limb,mode,glow,rx,rz};}
export function recipe(id:MobId):Recipe {
 const parts:Part[]=[]; const add=(...p:Parameters<typeof part>)=>parts.push(part(...p));
 let height=1.2, swarm=false, reuse:string|undefined; let eyes:[number,number,number]=[0,.8,.36];
 const eye=(x:number,y:number,z:number,s=.1,col=E)=>{add('oval',-x,y,z,s,s*.85,s*.45,col,6,0,1);add('oval',x,y,z,s,s*.85,s*.45,col,6,0,1);eyes=[0,y,z];};
 // Readable quad fallback (non-touched): thicker legs, snout, ears — not barrel+sticks+horns.
 const quad=(w:number,h:number,len:number,col:string,headColor=col)=>{height=h*1.7;add('oval',0,h*.88,0,w,h*.7,len*.92,col);add('oval',0,h*1.05,len*.28,w*.85,h*.55,w*.7,col);add('oval',0,h*1.22,len*.48,w*.62,h*.5,w*.58,headColor,6);add('oval',0,h*1.12,len*.62,w*.32,h*.28,w*.45,headColor,6);for(const z of [-len*.32,len*.28])for(const x of [-w*.36,w*.36]){add('oval',x,h*.48,z,w*.22,h*.42,w*.22,col,(x>0)===(z>0)?1:2);add('oval',x,h*.18,z,w*.16,h*.36,w*.16,col,(x>0)===(z>0)?1:2);}eye(w*.16,h*1.28,len*.55,w*.14);add('cone',0,h*.9,-len*.55,w*.22,w*.45,w*.55,col,5,0,0,-1.0);for(const x of [-w*.22,w*.22])add('cone',x,h*1.42,len*.42,w*.12,w*.28,w*.12,headColor,6);};
 switch(id){
 case 'mist_wisp': height=1.1;swarm=true;add('oval',0,.65,0,.7,.68,.6,V,7);add('cone',0,.28,0,.35,.6,.35,D,7,0,0,Math.PI);eye(.14,.73,.29,.15);break;
 case 'shadow_leaper':height=1.35;add('oval',0,.66,0,.58,.65,.47,D);add('oval',0,1.05,.08,.68,.52,.52,V,6);for(const x of [-.32,.32]){add('oval',x,.36,-.08,.23,.65,.33,L,x<0?1:2,0,0,0,x<0?-.35:.35);add('cone',x,1.32,.04,.2,.42,.2,D,6);}eye(.16,1.08,.32,.15);break;
 case 'light_eater':height=1.55;add('oval',0,.82,0,.83,1.08,.78,D);add('oval',0,1.23,.26,.78,.58,.62,V,6);add('oval',0,1.18,.56,.45,.32,.11,'#221a38',6);add('oval',0,1.2,.63,.13,.13,.08,'#ffe2a2',6,0,1);eye(.23,1.46,.44,.13);for(const x of [-.49,.49])add('oval',x,.8,.1,.22,.62,.24,L,x<0?3:4);break;
 case 'murk_slug':height=.72;for(let i=0;i<4;i++)add('oval',0,.28,-.56+i*.35,.72+i*.05,.46+i*.04,.65,i%2?V:D,5);add('oval',0,.44,.62,.82,.57,.62,V,6);for(const x of [-.25,.25])add('cone',x,.72,.68,.1,.34,.1,L,6);eye(.25,.82,.73,.13);break;
 case 'murk_guardian':height=2.15;add('box',0,1.12,0,1.05,1.05,.62,D);add('oval',0,1.86,.04,.7,.62,.62,V,6);for(const x of [-.63,.63]){add('box',x,1.15,.02,.45,.9,.48,V,x<0?3:4);add('box',x*.56,.38,0,.45,.74,.54,D,x<0?1:2);add('cone',x,1.76,0,.35,.45,.35,L,0);}eye(.17,1.88,.33,.17);add('oval',0,1.23,.36,.28,.4,.13,L,0,0,1);break;
 case 'murk_swarm':height=.9;swarm=true;for(let i=0;i<5;i++){const a=i*2.399;add('oval',Math.cos(a)*.35,.4+(.12*(i%3)),Math.sin(a)*.35,.3,.3,.3,i%2?V:L,7,0,1);}break;
 case 'touched_wolf':quad(.66,.9,1.28,'#625c73');reuse='wolf';break;
 case 'touched_boar':quad(.85,.72,1.18,'#6a504b');reuse='boar';add('oval',0,.85,.95,.46,.26,.28,D,6);for(const x of [-.3,.3])add('cone',x,.78,1.05,.1,.2,.1,'#c2b6c9',6,0,0,1.2);break;
 case 'touched_raven':case 'cave_bat':{height=.85;const bat=id==='cave_bat';if(!bat)reuse='bird';add('oval',0,.55,0,.35,.38,.48,D);add('oval',0,.72,.25,.32,.32,.32,V,6);for(const x of [-1,1]){add('box',x*.47,.57,0,.75,.055,bat?.58:.36,bat?'#493658':D,x<0?3:4,0,0,0,x*.16);add('cone',x*.8,.52,-.08,.35,.42,.2,V,x<0?3:4,0,0,1.3);}eye(.09,.76,.39,.085);if(bat){for(const x of [-.12,.12])add('cone',x,.93,.23,.13,.24,.13,D,6);}else add('cone',0,.67,.47,.13,.23,.15,'#bca6a3',6,0,0,Math.PI/2);break;}
 case 'touched_raccoon':quad(.6,.46,.83,'#777385');add('oval',0,.65,.51,.53,.32,.35,'#c5b7c1',6);add('box',0,.68,.68,.49,.12,.09,D,6);eye(.15,.69,.73,.09);for(let i=0;i<5;i++)add('oval',0,.43,-.53-i*.13,.24,.24,.22,i%2?D:L,5);break;
 case 'touched_pike':height=.52;add('oval',0,.3,0,.34,.37,1.5,'#655d83');add('oval',0,.31,.71,.29,.2,.48,V,6);add('cone',0,.56,-.07,.08,.38,.5,D);for(const x of [-.16,.16])add('cone',x,.3,-.84,.28,.38,.13,L,5,0,0,0,x*3);eye(.13,.38,.83,.09);break;
 case 'touched_gator':height=.62;add('box',0,.32,0,.64,.36,1.25,'#4c645c');add('box',0,.31,.94,.43,.19,.74,D,6);for(let i=0;i<5;i++){add('cone',0,.62,-.5+i*.24,.22,.25,.22,V);add('oval',0,.26,-.72-i*.17,.55-i*.08,.25-i*.025,.32,D,5);}for(const x of [-.43,.43])for(const z of [-.4,.45])add('oval',x,.13,z,.36,.2,.25,V,x<0?1:2);eye(.2,.47,.67,.11);break;
 case 'touched_eel':height=.52;for(let i=0;i<8;i++)add('oval',Math.sin(i*.7)*.28,.31,-.95+i*.26,.26,.28,.48,i%2?V:D,5);add('oval',0,.32,1,.33,.3,.41,V,6);eye(.11,.38,1.16,.08);break;
 case 'ore_beetle':height=.8;add('oval',0,.45,0,.86,.65,1.05,'#545368');add('oval',0,.5,.53,.48,.43,.43,V,6);for(const x of [-.48,.48])for(const z of [-.35,0,.35])add('box',x,.22,z,.46,.1,.13,D,x<0?1:2,0,0,0,x*.6);for(const x of [-.2,.2])add('cone',x,.85,0,.25,.55,.24,L,0,0,1);eye(.13,.55,.74,.11);break;
 case 'murk_mole':height=.78;add('oval',0,.4,0,.8,.62,1.1,D);add('oval',0,.55,.56,.61,.48,.5,V,6);add('oval',0,.46,.86,.22,.18,.15,'#cba1bb',6);for(const x of [-.43,.43])add('box',x,.17,.52,.44,.19,.48,L,x<0?3:4);eye(.15,.65,.75,.1);break;
 case 'harvestman_spider':height=.85;add('oval',0,.65,0,.62,.45,.62,D);add('oval',0,.65,.35,.46,.35,.39,V,6);for(const x of [-1,1])for(let i=0;i<4;i++){const z=-.42+i*.28;add('box',x*.52,.59,z,.66,.07,.08,L,x<0?1:2,0,0,0,x*.32);add('box',x*.9,.29,z,.08,.57,.08,D,x<0?1:2,0,0,0,-x*.22);}eye(.13,.69,.53,.1);break;
 default:{const role=id.slice(6),big=role==='thug',arch=role==='archer',fire=role==='arsonist',drover=role==='drover';height=big?2.03:1.8;const w=big?.76:.55;add('oval',0,.98,0,w,.72,.39,R);add('oval',0,1.48,.02,.47,.49,.44,C,6);add('box',0,1.23,.2,w*.9,.12,.09,B);for(const x of [-1,1]){add('oval',x*w*.67,.99,0,.21,.65,.22,R,x<0?3:4);add('box',x*.14,.36,0,.22,.64,.26,B,x<0?1:2);add('box',x*.14,.085,.09,.26,.17,.37,'#403229',x<0?1:2);add('oval',x*.105,1.5,.23,.075,.075,.035,B,6);add('box',x*.105,1.56,.24,.12,.035,.04,B,6,2,0,0,x*.25);add('box',x*w*.62,1.22,0,.24,.23,.32,'#88766a',x<0?3:4,2);}add('oval',0,1.75,.01,.75,.23,.65,B,6,1);add('cone',0,1.94,0,.48,.42,.48,R,6,1);add('box',0,1.76,0,.51,.18,.51,'#80736a',6,2);add('box',0,1.03,.24,w,.45,.12,'#80736a',0,2);if(arch){add('oval',.48,.94,.18,.12,.78,.28,B,4,2);}else if(fire){add('oval',0,.96,-.36,.45,.6,.45,B);add('box',.46,.65,.1,.11,.55,.11,B,4,2);add('oval',.46,.98,.1,.2,.23,.2,'#d99844',4,2,1);}else{add('box',.46,.65,.1,.1,big?.72:.52,.09,B,4,2);add('box',.46,1,.1,big?.35:.18,.12,.15,'#958b7e',4,2);}if(drover)add('oval',-.43,.75,.15,.3,.37,.27,'#bf975c',3);eyes=[0,1.5,.23];break;}
 }
 if(isTouched(id))reuse=TOUCHED[id];
 // The raccoon's striped oval tail already reads at 24 px; its shared touched renderer
 // adds three wisps separately, so omit redundant recipe wisps (1660 → 1468 tris).
 if(id.startsWith('touched_')&&id!=='touched_raccoon')for(let i=0;i<3;i++)add('oval',0,.12+i*.04,-.72-i*.28,.22+i*.12,.20,.38,L,7,0,0);
 if(id==='artel_drover'){height=2.84;eyes=[0,2.50,.145];}
 const shape=id.includes('swarm')||id.includes('guardian')||id.includes('slug')?'circle':id.includes('pike')||id.includes('eel')||id.includes('archer')?'strip':'cone';
 return {height,parts:murkArt(id)??artelArt(id)??undergroundArt(id)??parts,sockets:{eyes,mouth:[0,eyes[1]-.12,eyes[2]],tail:[0,height*.25,-.6],weak_point:[0,height*.65,.25]},telegraph:{shape,radius:1.6,length:2.5,angle:Math.PI/3},swarm,reuse};
}
export function telegraphSeconds(mode:Mode,speed=1):number{return Math.max(mode==='family'?1.2:.6,(mode==='family'?1.2:.6)/Math.max(.1,speed));}
export function lod(distance:number):0|1|2{return distance>80?2:distance>40?1:0;}
// Exact counts for procedural geometry: oval 8 sectors x 5 rings (64 tris), box 12, cone 8 sides (16).
export function triangleCount(r:Recipe):number{return r.parts.reduce((n,p)=>n+(p.mesh?p.mesh.indices.length/3:p.shape==='oval'?64:p.shape==='box'?12:16),0);}
