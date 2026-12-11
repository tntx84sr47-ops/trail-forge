// Source-extracted pose targets; mocked grounding/world, no renderer or final joint acceptance.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(main,pose,motion,action,craft,loco){
 const match=(s,r)=>{const m=s.match(r);if(!m)throw Error("source drift "+r);return m[0]};
 const keys=match(pose,/const KEYS = \[[\s\S]*?\] as const;/).replace(" as const","");
 const math=match(loco,/export const clamp = [^\n]+/).replace("export ","").replaceAll(":number","")+"\n"+match(loco,/export const smooth = [^\n]+/).replace("export ","").replaceAll(":number","");
 const actions=match(action,/export function actionDuration[\s\S]*?(?=export interface MotionEvent)/).replaceAll("export ","").replaceAll(":ActionKind","").replaceAll(":ActionSample","").replaceAll(":number","");
 const cm=motion.slice(motion.indexOf("const WORK"),motion.lastIndexOf("}")+1).replace("export class","class").replaceAll("private readonly ","").replaceAll("private ","").replace(":ActionKind|null","").replace(":ActionSample","").replaceAll(":THREE.Object3D|undefined","").replaceAll(":THREE.Object3D","").replaceAll(":'adult'|'child'|'toddler'","").replaceAll(":RigJoints","").replaceAll(":MotionEvent","").replaceAll("tool?:string|null","tool").replaceAll(":PoseVec","").replaceAll(":ActionKind","").replaceAll(":string","").replaceAll(":number","").replaceAll(":boolean","").replaceAll(":void","");
 const consts=craft.slice(craft.indexOf("export const CRAFT_BEAT"),craft.indexOf("export const CRAFT_STYLES")).replaceAll("export ","");
 const cp=craft.slice(craft.indexOf("const clamp01"),craft.indexOf("// -------------------------------------------------------------------------- OD-2c stage 2")).replaceAll("export ","").replaceAll(": PoseVec","").replaceAll(": CraftStyle","").replaceAll(": number","").replaceAll(": void","");
 const gp=match(craft,/export function gatherPose[\s\S]*?(?=\/\/ ------------------------------------------------------------------------- OD-2c stage 4)/).replace("export ","").replaceAll(": PoseVec","").replaceAll(": GatherKind","").replaceAll(": number","").replaceAll(": void","");
 const setters=["setWork","setCraft","setGather"].map(name=>match(pose,new RegExp("  "+name+"\\([^\\n]+")).replaceAll(": number","").replaceAll(": CraftStyle | null","").replaceAll(": string | null | undefined","")).join("\n");
 if(!(main.indexOf("character.poser?.setWork(")<main.indexOf("character.poser?.setCraft(")))throw Error("main order changed");
 const f=new Function(`${keys}\n${math}\n${actions}\n${cm}\n${consts}\n${cp}\n${gp}\nfunction animationGround(){return null}const isGatherKind=k=>['fiber','scrap','carcass'].includes(k);function blank(){return Object.fromEntries(KEYS.map(k=>[k,0]))}class P{constructor(){this.motion=new CharacterMotion({}, {getObjectByName(){},position:{x:0,z:0},rotation:{y:0}},'adult');this.gatherKind=null;this.craftStyle=null;this.fellT=-1;}${setters}}
 return function(style,kind,progress,dt,correct){const p=new P();const a=style?'craft':'harvest';const states=[];for(let frame=0;frame<3;frame++){const t=progress+frame*dt;const set=()=>{p.setCraft(style,t,8);p.setGather(kind)};if(correct)set();p.setWork(kind?t:-1,1,style?t:-1);if(!correct)set();let v=blank();if(style)craftPose(v,style,t,8,frame*dt);else gatherPose(v,kind,t,1);const orig={...v};p.motion.update(v,a,0,0,dt);states.push({frame,max:Math.max(...KEYS.map(k=>Math.abs(v[k]-orig[k]))),changed:KEYS.filter(k=>Math.abs(v[k]-orig[k])>1e-9)});}return states}`)();
 const rows=[];for(const rate of [30,60,120])for(const progress of [0,.1,.3,.58])for(const [style,kind] of [...["forge","sew","carve","twist","cook","grind","scrape","build"].map(s=>[s,null]),...["fiber","scrap","carcass"].map(k=>[null,k])]){const a=f(style,kind,progress,1/rate,false),b=f(style,kind,progress,1/rate,true);rows.push({rate,progress,style:style??kind,a,b})}
 return rows;
}
const rows=replay(...["client/src/main.ts","client/src/actors/pose.ts","client/src/actors/character-motion.ts","client/src/actors/action-motion.ts","client/src/actors/craft-motion.ts","client/src/actors/locomotion.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
assert.equal(rows.length,132);assert.ok(rows.every(x=>x.a[0].max>1e-9));assert.ok(rows.every(x=>x.a.slice(1).every(y=>y.max<1e-9)&&x.b.every(y=>y.max<1e-9)));console.log(JSON.stringify(rows,null,2));
