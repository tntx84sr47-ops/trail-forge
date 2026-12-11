/** Village landmark dressing: five regional palettes and six readable occupations.
 * No colliders or simulation; place on authored anchors with an existing footprint.
 */
import {RegionalMeshBuilder,REGIONAL_ART,variation,type RegionArt,type V3} from './regional-art-builder';
type Pal={[K in keyof typeof REGIONAL_ART.meadow]:number};
/** Real wall material of the building (PlacedBuild.mat): stone / metal walls replace the regional timber. */
export type WallMaterial='wood'|'stone'|'metal';
export type VillageBuilding='house'|'barn'|'forge'|'mill'|'dock'|'watchtower';
export const VILLAGE_BUILDINGS:VillageBuilding[]=['house','barn','forge','mill','dock','watchtower'];
export const BUILDING_FOOTPRINT:Record<VillageBuilding,[number,number]>={house:[4.6,5.4],barn:[6,7],forge:[5,5.6],mill:[4.4,4.4],dock:[4,7.5],watchtower:[3.6,3.6]};
function roof(b:RegionalMeshBuilder,p:Pal,w:number,d:number,y:number,rise:number,near:boolean){
 const r=Math.atan2(rise,w/2),len=Math.hypot(rise,w/2)+.27;
 for(const side of [-1,1]){
  b.box([side*w/4,y+rise/2,0],[len,.13,d+.55],p.roof,[0,0,-side*r]);
  if(near)for(let i=0;i<Math.ceil(d/.65);i++){
   const z=-d/2+.3+i*.65;
   b.beam([0,y+rise+.085,z],[side*(w/2+.18),y+.005,z],.045,p.edge,.045);
  }
 }
 b.beam([0,y+rise+.08,-d/2-.3],[0,y+rise+.08,d/2+.3],.14,p.edge);
 // Filled triangular gables, not an open roof gap.
 for(const side of [-1,1]){
  const z=side*(d/2-.03);
  for(let i=0;i<5;i++){
   const t=(i+.5)/5;
   b.box([0,y+rise*t,z],[w*(1-t)+.03,rise/5+.02,.13],p.wood);
  }
 }
}
function wall(b:RegionalMeshBuilder,p:Pal,w:number,d:number,y:number,h:number,near:boolean,door=true){
 // Door is an inset dark entrance; no separate collision is implied.
 b.box([0,y+h/2,-d/2],[w,h,.18],p.wood);
 for(const side of [-1,1]){
  b.box([side*w/2,y+h/2,0],[.18,h,d],p.wood);
  b.box([side*(w*.25+.25),y+h/2,d/2],[w*.5-.50,h,.18],p.wood);
 }
 const opening=door?Math.min(1.12,w*.26):0;
 if(door){
  b.box([0,y+(h+1.98)/2,d/2],[opening,h-1.98,.18],p.wood);
  b.box([0,y+.99,d/2-.12],[opening,1.98,.07],0x302a24);
  for(const x of [-opening/2,opening/2])b.box([x,y+1,d/2+.10],[.10,2,.13],p.edge);
  b.box([0,y+2,d/2+.10],[opening+.18,.12,.13],p.edge);
 }else b.box([0,y+h/2,d/2],[1,h,.18],p.wood);
 for(const sx of [-1,1])for(const sz of [-1,1])
  b.box([sx*w/2,y+h/2,sz*d/2],[.19,h+.05,.19],p.edge);
 for(const z of [-d/2,d/2])b.box([0,y+.20,z],[w,.18,.21],p.edge);
 for(const side of [-1,1]){
  const x=side*w*.30;
  b.box([x,y+1.53,d/2+.105],[.75,.68,.045],0x3f4b4b);
  for(const e of [-1,1])b.box([x+e*.42,y+1.53,d/2+.145],[.085,.86,.09],p.edge);
  for(const e of [-1,1])b.box([x,y+1.53+e*.40,d/2+.145],[.90,.085,.09],p.edge);
  b.box([x,y+1.53,d/2+.16],[.055,.73,.07],p.edge);
 }
 if(near)for(let i=1;i<Math.ceil(h/.43);i++){
  const yy=y+i*.43;
  for(const side of [-1,1])b.box([side*(w/2+.09),yy,0],[.018,.018,d],variation(p.edge,i,.18));
  b.box([0,yy,-d/2-.09],[w,.018,.018],p.edge);
 }
}
export function villageBuildingArt(kind:VillageBuilding,region:RegionArt,detail:'near'|'far'='near',material:WallMaterial='wood'){
 const base:Pal=REGIONAL_ART[region],p:Pal=material==='stone'?{...base,wood:base.stone}:material==='metal'?{...base,wood:base.iron}:base;
 const b=new RegionalMeshBuilder(),near=detail==='near';
 const [w,d]=BUILDING_FOOTPRINT[kind],coast=region==='lake'||region==='lighthouse';
 if(kind==='dock'){
  const y=.55,n=Math.ceil(d/.35);
  for(let i=0;i<n;i++)b.box([0,y-.06,-d/2+(i+.5)*d/n],[w,.12,d/n-.015],variation(p.wood,i));
  for(const s of [-1,1])for(let i=0;i<4;i++){
   const z=-d*.45+i*d*.3;
   b.cylinder([s*w*.42,.15,z],.12,.16,1.55,p.edge);
  }
  for(const s of [-1,1])b.beam([s*w*.42,.29,-d/2],[s*w*.42,.29,d/2],.20,p.edge);
  for(const x of [-w*.35,w*.35]){
   b.cylinder([x,y+.18,d*.37],.075,.10,.36,p.edge);
   b.ring([x,y+.18,d*.37],.07,.015,p.iron,[0,Math.PI/2,0]);
  }
  b.box([w*.29,y+.28,-d*.28],[.65,.56,.64],p.wood);
  return b.finish();
 }
 if(kind==='watchtower'){
  const top=4.5;
  for(const x of [-w*.40,w*.40])for(const z of [-d*.40,d*.40]){
   b.box([x,top/2,z],[.26,top,.26],p.edge);
   b.box([x,.20,z],[.45,.40,.45],p.stone);
  }
  for(const s of [-1,1]){
   b.beam([s*w*.4,.35,-d*.4],[s*w*.4,top-.30,d*.4],.16,p.wood);
   b.beam([s*w*.4,.35,d*.4],[s*w*.4,top-.30,-d*.4],.16,p.wood);
   b.beam([-w*.4,.35,s*d*.4],[w*.4,top-.30,s*d*.4],.16,p.wood);
  }
  b.box([0,top,0],[w,.22,d],p.wood);
  for(const s of [-1,1]){
   b.box([s*w*.47,top+.42,0],[.12,.68,d],p.wood);
   b.box([0,top+.42,s*d*.47],[w,.68,.12],p.wood);
  }
  roof(b,p,w,d,top+1.52,.86,near);
  for(const x of [-.24,.24])b.beam([x,.1,d*.51],[x,top,d*.39],.07,p.edge);
  for(let i=0;i<14;i++)b.box([0,.25+i*.30,d*(.51-i*.12/14)],[.56,.055,.08],p.wood);
  return b.finish();
 }
 const floor=coast?.36:.18,h=kind==='barn'?3.35:kind==='mill'?3.7:2.65;
 b.box([0,floor/2,0],[w+.12,floor,d+.12],p.stone);
 if(coast)for(const x of [-w*.4,w*.4])for(const z of [-d*.4,d*.4])
  b.box([x,.10,z],[.30,.45,.30],p.edge);
 wall(b,p,w,d,floor,h,near);
 roof(b,p,w,d,floor+h,kind==='barn'?1.6:kind==='mill'?1.35:1.18,near);
 if(kind==='forge'){
  // Chimney, hood and sheltered workbench distinguish the smithy from a house.
  b.box([-w*.29,2.4,-d*.22],[.74,4.8,.76],p.stone);
  b.box([-w*.29,4.82,-d*.22],[.88,.17,.88],p.edge);
  b.box([w*.25,floor+1.0,d*.73],[1.55,.17,1.05],p.edge);
  for(const x of [-.55,.55])for(const z of [-.34,.34])b.box([w*.25+x,floor+.46,d*.73+z],[.12,.92,.12],p.wood);
  b.box([w*.25,floor+1.19,d*.73],[.61,.20,.25],p.iron);
 }else if(kind==='mill'){
  // Readable stationary sail silhouette; animation belongs to the host.
  const y=floor+h+.26,z=d/2+.38;
  b.cylinder([0,y,z],.17,.17,.60,p.edge,[Math.PI/2,0,0]);
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.22,ex=Math.cos(a),ey=Math.sin(a);
   b.beam([0,y,z+.27],[ex*1.80,y+ey*1.80,z+.27],.12,p.edge);
   b.box([ex*1.18,y+ey*1.18,z+.29],[1.06,.39,.055],p.cloth,[0,0,a]);
  }
 }else if(kind==='barn'){
  for(const x of [-w*.32,w*.32])b.beam([x-.35,floor+.4,d/2+.16],[x+.35,floor+2.2,d/2+.16],.12,p.edge);
  b.box([0,floor+h-.55,d/2+.11],[1.1,.80,.10],p.edge);
 }else{
  b.box([w*.24,floor+.30,d*.68],[1.25,.10,.39],p.wood);
  for(const x of [-.49,.49])b.box([w*.24+x,floor+.15,d*.68],[.12,.30,.28],p.edge);
  b.box([-w*.28,floor+.30,-d*.25],[.72,.60,.72],p.stone);
 }
 return b.finish();
}
/** Local-space footprint with entrances kept along +Z. */
export function buildingAnchor(kind:VillageBuilding):V3{
 const [,d]=BUILDING_FOOTPRINT[kind];return [0,0,d*.5+.4];
}
