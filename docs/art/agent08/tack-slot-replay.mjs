// Independent controlled source replay; not actual renderer/mesh acceptance.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(play,tack,spec,shapes,json,e2e){
const defs=JSON.parse(json);
const own=play.match(/export const OWN_SLOTS = (\[[^\]]+\]) as const;/)?.[1];if(!own)throw Error("OWN_SLOTS changed");
const worn=play.slice(play.indexOf("export function wornOf"),play.indexOf("/** The horse's stats")).replace(/export function wornOf[^\n]+/,"function wornOf(h) {").replace(/const out:.*? = /,"const out = ").replace(" as GearHorse","").replaceAll(" as Grade","").replace("(r as { by?: string }).by","r.by");
const to=tack.slice(tack.indexOf("export function tackOf"),tack.indexOf("/** Bonus factor")).replace(/export function tackOf[^\n]+/,"function tackOf(h) {").replace(/const out:.*? = /,"const out = ").replace("(h as TackHorse | undefined)","h").replaceAll("slot as TackSlot","slot");
const tp=spec.slice(spec.indexOf("export function tackArtPieces"),spec.indexOf("export function tackArtKey")).replace("export function","function").replace("worn:Partial<Record<GearSlot,WornGear>>,tamed:boolean,adult:boolean):TackArtPiece[]","worn,tamed,adult)").replace("const out:TackArtPiece[]","const out").replaceAll("row.grade!","row.grade").replaceAll("row.max!","row.max").replaceAll("row.cond!","row.cond");
const sh=shapes.slice(shapes.indexOf("export function tackShapes")).replace("export function tackShapes(piece:TackArtPiece,detail:'near'|'mid'):TackPart[]","function tackShapes(piece,detail)").replaceAll("parts:TackPart[]","parts").replaceAll(":TackAnchor","").replaceAll(":TackVec[][]","").replaceAll(":TackVec[]","").replaceAll(":TackVec","").replaceAll(":number","").replaceAll(":string","").replaceAll(" as TackVec","").replaceAll(" as TackAnchor","").replaceAll("rows[2]!","rows[2]").replaceAll("rows[1]!","rows[1]").replaceAll("[66,55,43][i]!","[66,55,43][i]");
const fixture=e2e.match(/h\.gear = (\{[^\n]+?\});/)?.[1];if(!fixture)throw Error("fixture changed");
const code=`const OWN_SLOTS=${own};const raw=${JSON.stringify(defs)};const HORSE_GEAR=Object.fromEntries(raw.gear.map(g=>[g.id,g]));const GEAR_SLOTS=raw.slots;const gearForLegacy=id=>raw.gear.find(g=>g.legacy===id)?.id??null;const gearMax=()=>100,tackMax=()=>100;${to}\n${worn}\n${tp}\n${sh}\nconst fixture=${fixture};
const cases=[['current e2e',fixture,{}],['empty',{},{}],['real bridle',{bridle:{id:'leather_bridle',g:0,dur:30}},{}],['real saddle',{saddle:{id:'trail_saddle',g:1,dur:40}},{}],['both valid',{saddle:{id:'trail_saddle',g:1,dur:40},bridle:{id:'leather_bridle',g:0,dur:30}},{}],['pack and blanket',{}, {pack:'pack_saddle',blanket:'horse_blanket'}],['real horseshoes',{horseshoes:{id:'iron_shoes',g:0,dur:30}},{}]];
return cases.map(([label,gear,tack])=>{const worn=wornOf({gear,tack});const pieces=tackArtPieces(worn,true,true);return {label,worn:Object.entries(worn).map(([s,r])=>[s,r.id]),pieces:pieces.map(p=>p.id),near:pieces.flatMap(p=>tackShapes(p,'near')).length,mid:pieces.flatMap(p=>tackShapes(p,'mid')).length}});`;
return new Function(code)();
}
const result=replay(...["shared/horse-gear-play.ts","shared/horse-tack.ts","client/src/render/gfx/horse-tack-art-spec.ts","client/src/render/gfx/horse-tack-shapes.ts","data/horse-gear.json","tests/e2e/lead-horse-tack-art.spec.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
console.log(JSON.stringify(result,null,2));
assert.equal(result[0].worn.length,1);assert.equal(result[0].pieces.length,0);assert.ok(result[2].near>0);assert.equal(result[3].near,0);assert.equal(result[4].near,result[2].near);assert.ok(result[5].near>0);assert.equal(result[6].near,4);
