// Existing main hand-prop pulse replay; fake rig objects only.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(main,craft,pose,lantern){
 const block=main.slice(main.indexOf("  const tool = p.anim === 'craft'"),main.indexOf("  // G178/G189: off-hand lantern"));
 if(!block.includes("adam.holdTool")||!block.includes("toolPulse = tool || ''"))throw Error("source drift");
 const c=craft.slice(craft.indexOf("const BY_ID"),craft.indexOf("/** Seated / kneeling")).replace(/const BY_ID:[^=]+=/,"const BY_ID =").replaceAll("export ","").replace("recipeId: string | undefined | null","recipeId").replace("): CraftStyle",")").replace("style: CraftStyle","style").replace("): string | null",")").replace("BY_ID[id]!","BY_ID[id]");
 const flash=pose.match(/flashTool\(\): string \| null \| undefined \{[^\n]+\}/)?.[0]?.replace("(): string | null | undefined","()");
 if(!flash)throw Error("flash tool drift");
 const fn=new Function(`${c}\nfunction mealTool(k){return k==='eat'?'meat':'water_skin'}function gatherTool(k){return k==='fiber'?'sickle':k==='scrap'?'pick':'knife'}\nreturn function run(frames,candidate){let toolPulse='',companionPulse='',heroCalls=0,adamCalls=0,hero=null,helper=null;const character={holdTool(x){hero=x??null;heroCalls++}},adam={holdTool(x){helper=x??null;adamCalls++}};return frames.map(f=>{const p={anim:f.anim??'idle'},game={state:{craftQueue:f.recipe?[{recipeId:f.recipe}]:[],hotbar:[f.hotbar??null],hotbarIndex:0,companion:{helping:!!f.helping}}};character.poser={meal:f.meal,flash:f.flash,gatherKind:f.gatherKind,workT:f.workT??-1,${flash}};if(candidate){const raw=p.anim==='craft'?craftTool(craftStyle(game.state.craftQueue[0]?.recipeId)):character.poser.flashTool();const tool=p.anim==='craft'?raw:raw??game.state.hotbar[0];const next=tool??'';if(next!==toolPulse){toolPulse=next;character.holdTool(tool??null)}const nextHelper=game.state.companion.helping?next:'';if(nextHelper!==companionPulse){companionPulse=nextHelper;adam.holdTool(nextHelper||null)}}else{${block}}return {label:f.label,hero,helper,heroCalls,adamCalls}})}`)();
 const frames=[{label:"idle axe",hotbar:"axe"},{label:"help starts",hotbar:"axe",helping:true},{label:"help continues",hotbar:"axe",helping:true},{label:"select pick while helping",hotbar:"pick",helping:true},{label:"help ends",hotbar:"pick"},{label:"idle after help",hotbar:"pick"},{label:"twist starts",anim:"craft",recipe:"craft_rope",hotbar:"pick"},{label:"twist 60 frames",anim:"craft",recipe:"craft_rope",hotbar:"pick"},...Array.from({length:59},()=>({label:"twist held",anim:"craft",recipe:"craft_rope",hotbar:"pick"})),{label:"craft ends",hotbar:"pick"},{label:"empty selection",hotbar:null},{label:"empty steady",hotbar:null}];
 const original=fn(frames,false),candidate=fn(frames,true);
 const fl=lantern.slice(lantern.indexOf("export function shouldHoldOffhandLantern"),lantern.indexOf("export const OFFHAND")).replace(/export function shouldHoldOffhandLantern\(opts: \{[\s\S]*?\}\): boolean/,"function shouldHoldOffhandLantern(opts)");
 const want=new Function(fl+"\nreturn shouldHoldOffhandLantern")();
 return {frames:frames.length,original,candidate,lantern:["axe","bow","crossbow","dart_rifle","net_gun","needle",null].map(rightTool=>({rightTool,night:want({timeOfDay:.9,rightTool}),day:want({timeOfDay:.5,rightTool})})),gateMismatch:{flashUsesAnim:flash.includes("this.anim"),flashUsesCarry:flash.includes("this.carry")}};
}
const r=replay(...["client/src/main.ts","client/src/actors/craft-motion.ts","client/src/actors/pose.ts","client/src/actors/offhand-lantern.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
assert.equal(r.original[1].helper,null);assert.equal(r.candidate[1].helper,'axe');assert.equal(r.original[4].helper,'pick');assert.equal(r.candidate[4].helper,null);assert.ok(r.original[66].heroCalls-r.original[6].heroCalls>=60);assert.equal(r.candidate[66].heroCalls,r.candidate[6].heroCalls);console.log(JSON.stringify(r,null,2));
