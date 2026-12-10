// Controlled replay of the mounted speed hint, not visual acceptance.
// Run in checkout with identical source: node docs/art/agent08/mounted-gait-replay.mjs
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(loco,motion,rig,fauna) {
 const helpers=loco.split("\n").filter(x=>/export const (clamp|smooth)|export function poseHz/.test(x)).join("\n").replaceAll("export ","").replaceAll(":number","");
 let m=motion.replace(/^import[^\n]*\n/m,"").replace(/^export type[^\n]*\n/m,"").replace(/^export interface[^\n]*\n/m,"").replaceAll("export ","").replaceAll(":number","").replaceAll(":string","").replaceAll(":QuadGait","").replaceAll(":AnimalSample","").replaceAll(":{walk;trot;gallop}","").replaceAll(":boolean","").replaceAll("private ","");
 let r=rig.slice(rig.indexOf("export class AnimalRigMotion"),rig.indexOf("export function faunaMotion")).replaceAll("export ","").replaceAll("private readonly ","").replaceAll("private ","").replaceAll(":THREE.Group","").replaceAll(":THREE.Object3D[]","").replaceAll("?:THREE.Object3D","").replaceAll(":string","").replaceAll(":FaunaState","").replaceAll("?:number","").replaceAll(":number","").replaceAll(":void","");
 const hint=fauna.match(/const speedHint = h\.mounted \? \(\(h\.dashT \?\? 0\) > 0 \? 7\.2 : 4\.0\) : undefined;/)?.[0];if(!hint)throw Error("live hint changed");
 const body=`${helpers}\n${m}\n${r}\nfunction root(){return {userData:{motionLegs:Array.from({length:4},()=>({rotation:{z:0}}))},position:{set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{set(x,y,z){Object.assign(this,{x,y,z})}}};}
 function getHint(h){${hint} return speedHint;}
 function run(hz,steps,fix){const o=root(),a=new AnimalRigMotion(o,'horse');let x=0;return steps.map(([label,seconds,v,mounted,dash])=>{let maxLeg=0,maxBob=0,minSpeed=Infinity,maxSpeed=0,tailLeg=0,tailBob=0;for(let i=0;i<hz*seconds;i++){x+=v/hz;const h={x,y:0,z:0,yaw:0,mounted,dashT:dash?1:0};a.update(h,1/hz,0,0,fix?undefined:getHint(h));const leg=Math.max(...o.userData.motionLegs.map(x=>Math.abs(x.rotation.z)));maxLeg=Math.max(maxLeg,leg);maxBob=Math.max(maxBob,o.position.y);if(i>=hz*(seconds-1)){tailLeg=Math.max(tailLeg,leg);tailBob=Math.max(tailBob,o.position.y);minSpeed=Math.min(minSpeed,a.movementSpeed);maxSpeed=Math.max(maxSpeed,a.movementSpeed);}}return {label,end:a.movementSpeed,tailMin:minSpeed,tailMax:maxSpeed,tailLeg,tailBob,maxLeg,maxBob};});}
 const steps=[['unmounted idle',2,0,false,false],['mounted idle',3,0,true,false],['mounted walk',3,1.2,true,false],['mounted trot',3,4,true,false],['mounted gallop',3,7.2,true,true],['mounted stop',3,0,true,false],['dismount idle',3,0,false,false]];
 return [30,60,120].map(hz=>({hz,baseline:run(hz,steps,false),candidate:run(hz,steps,true)}));`;
 return new Function(body)();
}
const result=replay(...["client/src/actors/locomotion.ts","client/src/actors/animal-motion.ts","client/src/actors/animal-rig.ts","client/src/actors/fauna.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
assert.ok(((rows)=>rows.every(({baseline:b,candidate:c})=>b[1].end>3.9&&b[5].end>3.9&&c[1].tailLeg===0&&c[5].tailLeg===0&&Math.abs(c[2].end-1.2)<.01&&Math.abs(c[3].end-4)<.01&&Math.abs(c[4].end-7.2)<.01))(result));console.log(JSON.stringify(result,null,2));
