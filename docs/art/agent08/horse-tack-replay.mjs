// Agent 08 controlled source replay. Node only; NOT Three/browser/native evidence.
// Run from any directory: node docs/art/agent08/horse-tack-replay.mjs [--require-fixed]
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(coat,bind,spec) {
 const paint=coat.slice(coat.indexOf("export function paintHorse"),coat.indexOf("/**\n * How many horses")).replace("export function paintHorse(g: THREE.Group, h: HorseState): void","function paintHorse(g,h)").replace(" instanceof THREE.Material"," instanceof MockMaterial").replace("new THREE.MeshStandardMaterial","new MockMaterial").replace(" as THREE.Material","");
 const sync=bind.slice(bind.indexOf(" sync(state:TackArtState):void{"),bind.indexOf("\n clear():")).replace("sync(state:TackArtState):void","sync(state)");
 const key=spec.match(/export function tackArtKey[^\n]+/)[0].replace("export function","function").replace("pieces:readonly TackArtPiece[],detail:TackDetail","pieces,detail");
 const detail=spec.slice(spec.indexOf("export function tackDetail")).replace("export function","function").replace("distance:number,pressure:number,batterySaver:boolean):TackDetail|undefined","distance,pressure,batterySaver)");
 const pieces=spec.slice(spec.indexOf("export function tackArtPieces"),spec.indexOf("export function tackArtKey")).replace("export function","function").replace("worn:Partial<Record<GearSlot,WornGear>>,tamed:boolean,adult:boolean):TackArtPiece[]","worn,tamed,adult)").replace("const out:TackArtPiece[]","const out").replaceAll("row.grade!","row.grade").replaceAll("row.max!","row.max").replaceAll("row.cond!","row.cond");
 if(!sync.includes("if(key===this.key)return;")&&!sync.includes("if(key===this.key){this.legacyVisible(false);return;}"))throw Error("Source changed: inspect adapter, do not certify unknown source");
 const body=`const COAT_RGB={bay:[1,2,3],black:[4,5,6]};const horseCoatStats={painted:0,shown:{}};class MockMaterial{};const WHITE=0;let id={coat:'bay',marking:'none',height:1.55,build:.5},years=5;const horseIdentityFor=()=>id,source=()=>({}),horseAgeYears=()=>years,parts=g=>g.p,batchRig=()=>{};const HORSE_GEAR={trail_saddle:{id:'trail_saddle',slot:'saddle',set:'trail'}},GEAR_SLOTS=['saddle'],gearForLegacy=()=>undefined;${paint}\n${key}\n${detail}\n${pieces}\nfunction buildTackArt(pieces){return new Map(pieces.map(p=>['body',{}]));}
 function run(syncFn,mode){const legacy=Array.from({length:8},()=>({visible:true}));const h={id:'h',tamed:mode!=='tame'};const g={userData:{},p:{body:[],deep:[],mane:[],blaze:null,cannons:[],tack:legacy,baseScale:1},scale:{set(){}}};id={coat:'bay',marking:'none',height:1.55,build:.5};years=5;let builds=0;const b={key:'',body:{add(){builds++}},legacyVisible(on){legacy.forEach(o=>o.visible=on)},clear(){this.key=''},sync:syncFn};const state={worn:mode==='tame'?{}:{saddle:{id:'trail_saddle',grade:0,max:40,cond:40}},tamed:h.tamed,adult:true,distance:6,pressure:0,batterySaver:false,proceduralVisible:true};const frame=()=>{paintHorse(g,h);b.sync(state);return legacy.filter(o=>o.visible).length};const first=frame();if(mode==='tame'){h.tamed=state.tamed=true;}else if(mode==='repaint'){id={...id,coat:'black'};}else if(mode==='far'){state.distance=24;}else if(mode==='gear'){state.worn={};}const second=frame(),third=frame();if(mode==='far'){state.distance=6;}const fourth=frame();return {mode,first,second,third,fourth,builds};}
 const orig=({${sync}}).sync;const patched=({${sync.replace("if(key===this.key)return;","if(key===this.key){this.legacyVisible(false);return;}")}}).sync;return {actual:['tame','repaint','far','gear','steady'].map(m=>run(orig,m)),candidate:['tame','repaint','far','gear','steady'].map(m=>run(patched,m))};`;
 return new Function(body)();
}
const paths=["client/src/render/world2/horse-coat.ts","client/src/render/gfx/horse-tack-art-binding.ts","client/src/render/gfx/horse-tack-art-spec.ts"];
const r=replay(...paths.map(p=>readFileSync(resolve(root,p),'utf8')));
const expected=[0,0,8,0,0];
function verify(rows){rows.forEach((x,i)=>{assert.equal(x.first,0,x.mode);assert.equal(x.second,expected[i],x.mode);assert.equal(x.third,expected[i],x.mode);assert.equal(x.fourth,0,x.mode);});}
console.log(JSON.stringify(r,null,2));
verify(r.candidate);
if(process.argv.includes('--require-fixed'))verify(r.actual);
else if(r.actual[0].second===8&&r.actual[1].second===8)console.log('Known baseline reproduced; candidate passes controlled replay.');
else verify(r.actual);
