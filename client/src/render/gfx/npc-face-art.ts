/** Character close-up art candidate. Stable face morphology and occupation silhouettes.
 * Head-local +Z forward, chin y=0. No change to canon, saves or the live hero rig.
 */
import * as THREE from 'three';
import {RegionalMeshBuilder,artMesh,type V3} from './regional-art-builder';
import {NPC_PROFILES} from '../../mobs/npc-profiles';
import {SKIN_TONES} from '@shared/hero-look.ts';

type Hair='short'|'long'|'bun'|'bald'|'buzz';
export type FaceArt={id:string;skin:string;hair:string;style:Hair;beard:string;
 width:number;length:number;jaw:number;nose:number;eyeGap:number;brow:number;age:number;build:number;cloth:string;role:string};
const PERSON:Record<string,[number,number,number,number,number,number,number,number]>={
 elder_lakeside:[.92,1.04,.82,.95,1.03,-.08,.85,.42],
 elder_forest:[1.08,1.13,.98,1.20,.95,.14,.90,.65],
 elder_meadow:[1.03,.95,.91,.82,1.10,-.12,.76,.53],
 elder_ridge:[.87,1.15,.90,1.32,.90,.18,.92,.48],
 elder_coast:[1.10,.96,.96,1.08,1.04,.04,.80,.58],
 keeper_iva:[.88,1.11,.77,.91,1.08,-.12,.15,.36],
 captain_soot_npc:[1.05,1.04,1.20,1.15,.95,.20,.50,.72],
 resident_fisher:[.98,1.04,1.06,1.15,.96,.02,.48,.53],
 resident_lumberjack:[1.15,.96,1.16,1.02,1.08,.10,.35,.88],
 resident_farmer:[1.06,.97,.90,.88,1.08,-.04,.28,.64],
 resident_horsekeeper:[.94,1.09,1.08,1.13,.93,.05,.39,.58],
 resident_miner:[1.13,.93,1.18,.91,1.06,.13,.52,.86],
 resident_sailor:[.95,1.11,.96,1.18,.97,.09,.61,.55],
 resident_trader:[.89,1.06,.81,1.08,.95,-.08,.32,.43],
 resident_marketman:[1.08,.98,1.05,.93,1.10,-.01,.43,.68],
 resident_smith:[1.17,1.03,1.20,1.12,1.02,.17,.66,.91],
 resident_herbalist:[.91,1.12,.84,.95,1.03,-.14,.40,.39],
 resident_child_girl:[1.06,.90,.80,.70,1.12,-.09,0,.36],
 resident_child_boy:[1.00,.91,.86,.76,1.08,-.04,0,.42],
};
export const FACE_ART:FaceArt[]=NPC_PROFILES.map(p=>{
 const [width,length,jaw,nose,eyeGap,brow,age,build]=PERSON[p.id]??[1,1,1,1,1,0,.3,.5];
 return {id:p.id,skin:SKIN_TONES[p.look.skin??1]??SKIN_TONES[1],hair:p.look.hairColor??'#33291f',
  style:p.look.hairStyle??'short',beard:p.look.beard??'none',width,length,jaw,nose,eyeGap,brow,age,build,cloth:p.look.topColor??'#756857',role:p.role};
});
const col=(s:string)=>Number.parseInt(s.slice(1),16);
export function npcFaceArt(f:FaceArt,detail:'near'|'far'='near'){
 const b=new RegionalMeshBuilder(),skin=col(f.skin),hair=col(f.hair),cloth=col(f.cloth),near=detail==='near';
 const tone=(n:number,k:number)=>new THREE.Color(n).multiplyScalar(k);
 const w=.145*f.width,h=.30*f.length,j=f.jaw;
 const oval=(p:V3,s:V3,c:number|THREE.Color,seg=10)=>b.add(new THREE.SphereGeometry(1,seg,7),c,p,[0,0,0],s);
 // Continuous skull/jaw profile: lower jaw width changes independently of temples and crown.
 const profile=[[0,0],[w*.38,h*.025],[w*.70*j,h*.12],[w*.91*j,h*.28],[w*.94,h*.43],[w,h*.65],[w*.91,h*.84],[w*.64,h*.96],[0,h]];
 b.add(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),near?18:10),skin,[0,0,0],[0,0,0],[1,1,.84]);
 const eyeY=h*.61,ex=w*.43*f.eyeGap,ez=w*.77;
 for(const side of [-1,1]){
  oval([side*w*.98,h*.48,-.007],[.023,.042,.024],tone(skin,.91),8);
  oval([side*ex,eyeY,ez],[.027,.013,.013],0xe8ded0,8);
  oval([side*ex,eyeY,ez+.009],[.010,.011,.008],0x574f3e,8);
  oval([side*ex,eyeY,ez+.015],[.005,.006,.004],0x191714,6);
  b.beam([side*(ex-.026),eyeY+.027,ez],[side*(ex+.026),eyeY+.027+side*f.brow*.035,ez-.002],.008,tone(hair,.88),.007);
  if(near&&f.age>.5){
   b.beam([side*(ex+.025),eyeY-.019,ez-.003],[side*(ex+.043),eyeY-.027,ez-.008],.004,tone(skin,.71));
   b.beam([side*w*.48,h*.32,w*.76],[side*w*.55,h*.23,w*.68],.005,tone(skin,.79));
  }
 }
 oval([0,h*.49,w*.86],[.022*f.nose,.048,.033*f.nose],tone(skin,.96),10);
 oval([0,h*.40,w*.98],[.028*f.nose,.020,.026*f.nose],skin,10);
 b.beam([-.031,h*.25,w*.77],[.031,h*.25,w*.77],.009,tone(skin,.48),.006);
 oval([0,h*.23,w*.76],[.031,.010,.011],tone(skin,.88),8);
 if(f.style!=='bald'){
  b.add(new THREE.SphereGeometry(1,near?14:9,7,0,Math.PI*2,0,Math.PI*.52),hair,[0,h*.72,-.012],[0,0,0],[w*1.055,h*.33,w*.88]);
  if(f.style==='long'||f.style==='bun')oval([0,h*.55,-w*.64],[w*.92,h*.40,w*.43],hair);
  if(f.style==='long')for(const s of [-1,1])oval([s*w*.82,h*.28,-w*.45],[.039,h*.36,.058],hair,8);
  if(f.style==='bun')oval([0,h*.79,-w*1.02],[.065,.065,.058],hair);
  if(f.style==='short')oval([w*.22,h*.89,w*.34],[w*.68,h*.10,.058],hair);
 }
 if(f.beard!=='none'){
  const size=f.beard==='full'?.13:f.beard==='short'?.075:.035;
  oval([0,h*.12-size*.15,w*.58],[w*.72*j,size,w*.33],hair);
 }
 // A neck and occupation-specific shoulder silhouette make the comparison useful at game distance.
 b.cylinder([0,-.065,0],.052,.066,.15,skin,[0,0,0],10);
 const shoulder=.22+.07*f.build;
 oval([0,-.22,-.01],[shoulder,.15,.115],cloth);
 b.ring([0,-.10,0],.073,.014,tone(cloth,.62).getHex(),[Math.PI/2,0,0]);
 if(['smith','miner','lumberjack'].includes(f.role)){
  b.box([0,-.24,.105],[.19,.22,.025],0x654a36);
  for(const s of [-1,1])b.beam([s*.075,-.12,.07],[s*.075,-.31,.12],.035,0x59452f);
 }else if(['fisher','sailor','horsekeeper'].includes(f.role)){
  b.beam([-.16,-.13,.07],[.16,-.29,.10],.049,0x857050);
 }else if(f.role==='keeper'){
  b.ring([0,-.20,.12],.034,.008,0xc5b8dc);
 }else if(f.role==='elder'){
  b.box([0,-.17,.10],[.28,.035,.025],tone(cloth,1.30));
 }
 return artMesh(b.finish());
}
