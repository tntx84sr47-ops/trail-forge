// Existing carry gate and event clock replay; mock scene; not proof of reachable player event combination.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(pose,motion,action,loco){
 const match=(s,r)=>{const m=s.match(r);if(!m)throw Error("source drift "+r);return m[0]};
 const keys=match(pose,/const KEYS = \[[\s\S]*?\] as const;/).replace(" as const","");
 const math=match(loco,/export const clamp = [^\n]+/).replace("export ","").replaceAll(":number","")+"\n"+match(loco,/export const smooth = [^\n]+/).replace("export ","").replaceAll(":number","");
 const actions=match(action,/export function actionDuration[\s\S]*?(?=export interface MotionEvent)/).replaceAll("export ","").replaceAll(":ActionKind","").replaceAll(":ActionSample","").replaceAll(":number","")+"\n"+action.slice(action.indexOf("export function actionForEvent")).replace("export ","").replace(":MotionEvent","").replace("tool?:string|null","tool").replace(":ActionKind|null","");
 const cm=motion.slice(motion.indexOf("const WORK"),motion.lastIndexOf("}")+1).replace("export class","class").replaceAll("private readonly ","").replaceAll("private ","").replace(":ActionKind|null","").replace(":ActionSample","").replaceAll(":THREE.Object3D|undefined","").replaceAll(":THREE.Object3D","").replaceAll(":'adult'|'child'|'toddler'","").replaceAll(":RigJoints","").replaceAll(":MotionEvent","").replaceAll("tool?:string|null","tool").replaceAll(":PoseVec","").replaceAll(":ActionKind","").replaceAll(":string","").replaceAll(":number","").replaceAll(":boolean","").replaceAll(":void","");
 if(!pose.includes("const contact = !this.carry && this.motion.update"))throw Error("carry gate changed");
 const run=new Function(`${keys}\n${math}\n${actions}\n${cm}\nfunction animationGround(){return null}const blank=()=>Object.fromEntries(KEYS.map(k=>[k,0]));return function(ev,rate,seconds,carry){const dt=1/rate;const m=new CharacterMotion({}, {getObjectByName(){},position:{x:0,z:0},rotation:{y:0}},'adult');m.event(ev);m.update(blank(),'idle',0,0,dt);const before=m.elapsed;for(let i=0;i<Math.round(seconds*rate);i++){if(!carry)m.update(blank(),'idle',0,0,dt);}const after=m.elapsed,kind=m.kind,t=blank();const contact=m.update(t,'idle',0,0,dt);return {before,after,kind,contact,max:Math.max(...KEYS.map(k=>Math.abs(t[k]))),changed:KEYS.filter(k=>Math.abs(t[k])>1e-9)};}`)();
 const rows=[];for(const rate of [30,60,120])for(const sec of [2,5])for(const [name,ev] of [["tree",{type:"gatherHit",kind:"tree"}],["stone",{type:"gatherHit",kind:"stone"}],["build",{type:"build"}],["craft",{type:"craftHit"}]])rows.push({name,rate,sec,carry:run(ev,rate,sec,true),control:run(ev,rate,sec,false)});
 return rows;
}
const rows=replay(...["client/src/actors/pose.ts","client/src/actors/character-motion.ts","client/src/actors/action-motion.ts","client/src/actors/locomotion.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
assert.equal(rows.length,24);assert.ok(rows.every(x=>x.carry.max>1e-9&&x.carry.kind&&x.carry.before===x.carry.after&&x.control.max===0));console.log(JSON.stringify(rows,null,2));
