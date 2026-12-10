// REAL-1 P0: historical stable/pasture cache witness and conceptual reconciliation.
// Node CLI requires exact pinned git object. Mocks, not actual Three or gameplay.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="053dce73975a64ff16110f05e7da5ed95ca17e66";
const get=p=>execFileSync("git",["show",pin+":"+p],{encoding:"utf8"});
const s=get("client/src/render/world2/stables-mesh.ts"),p=get("client/src/render/world2/pasture-mesh.ts");
const su=s.slice(s.indexOf("  update(state:"),s.indexOf("  private build(")).replace("state: GameState, heightAt: (x: number, z: number) => number): void","state,heightAt)").replace("this.geos[0]!","this.geos[0]");
const pu=p.slice(p.indexOf("  private context("),p.indexOf("  private build(")).replace("private context(game: Game): HeightContext","context(game)").replace("update(game: Game): void","update(game)");
let alloc=0,dispose=0,double=0,builds=0;
class G{children=[];add(m){this.children.push(m)}remove(m){this.children=this.children.filter(x=>x!==m)}}
class M{constructor(geometry,mat){this.geometry=geometry;this.mat=mat;this.userData={};this.visible=true}}
function geo(records){alloc++;return {records,clone(){return geo(records.map(x=>({...x})))},dispose(){if(this.dead)double++;else{this.dead=true;dispose++}}}}
const THREE={Group:G,Mesh:M},stables=st=>st.horseLife?.stables??[],merge=gs=>geo(gs.flatMap(g=>g.records));
const S=new Function("THREE","stables","mergeGeometries","class S{group=new THREE.Group();stats={stables:0};built=new Set();geos=[];mesh=null;mat={};"+su+"}return S")(THREE,stables,merge);
const P=new Function("THREE","stables","createHeightContext","pastureFence","DRAW_M","class P{group=new THREE.Group();stats={paddocks:0,posts:0,rails:0,shown:0};built=new Map();ctx=null;key='';"+pu+"}return P")(THREE,stables,(seed,mapId,worldV)=>({seed,mapId,worldV}),(s,c)=>({cx:s.x,cz:s.z,id:s.id,posts:[{}],seed:c.seed}),220);
const a={id:"stable:meadow",x:10,z:20,yaw:0},b={id:"stable:ridge",x:70,z:80,yaw:1};
const key=st=>[st.seed,st.mapId,st.worldV,...stables(st).map(q=>[q.id,q.x,q.z,q.yaw].join(":")).sort()].join("|");
function run(candidate){
 alloc=dispose=double=builds=0;let sv=new S(),pv=new P(),last;
 sv.build=(x,z,yaw,h)=>{builds++;return geo([{x,z,yaw,y:h(x,z)}])};
 pv.build=(f,c)=>{builds++;const m=new M(geo([{x:f.cx,z:f.cz,seed:c.seed}]),{});m.userData={cx:f.cx,cz:f.cz};pv.stats.posts++;return m};
 const cases=[{label:"initial",seed:42,list:[a]},{label:"add",seed:42,list:[a,b]},{label:"same ID relocated",seed:42,list:[{...a,x:11},b]},{label:"remove one",seed:42,list:[b]},{label:"seed change, reused ID",seed:99,list:[{...b,x:120,z:200}]},{label:"empty",seed:99,list:[]},{label:"restore",seed:99,list:[a]},{label:"yaw change",seed:99,list:[{...a,yaw:2}]},{label:"map change",seed:99,mapId:"florida",list:[a]}];
 let results=[];
 for(const t of cases){
  const st={seed:t.seed,mapId:t.mapId??"moontrail",worldV:2,horseLife:{stables:t.list},player:{position:{x:0,z:0}}},k=key(st);
  if(candidate&&last!==k){
   for(const g of sv.geos)g.dispose();
   if(sv.mesh){sv.group.remove(sv.mesh);sv.mesh.geometry.dispose()}
   sv.geos=[];sv.mesh=null;sv.built.clear();sv.stats.stables=0;
   for(const m of pv.built.values()){pv.group.remove(m);m.geometry.dispose()}
   pv.built.clear();pv.stats.paddocks=pv.stats.posts=pv.stats.rails=pv.stats.shown=0;pv.ctx=null;last=k;
  }
  sv.update(st,()=>t.seed);pv.update({state:st});
  const exp=t.list.map(x=>[x.x,x.z,x.yaw,t.seed].join(",")).sort().join("|"),got=(sv.mesh?.geometry.records??[]).map(x=>[x.x,x.z,x.yaw,x.y].join(",")).sort().join("|");
  const expP=t.list.map(x=>[x.x,x.z,t.seed].join(",")).sort().join("|"),gotP=pv.group.children.flatMap(x=>x.geometry.records).map(x=>[x.x,x.z,x.seed].join(",")).sort().join("|");
  const before=builds;
  for(let i=0;i<60;i++){sv.update(st,()=>t.seed);pv.update({state:st})}
  results.push({case:t.label,stable:got===exp&&sv.stats.stables===t.list.length,pasture:gotP===expP&&pv.stats.paddocks===t.list.length,idleRebuilds:builds-before});
 }
 return {results,alloc,dispose,double,live:alloc-dispose,builds};
}
const original=run(false),candidate=run(true);
assert.equal(original.results.filter(x=>x.stable).length,2);
assert.equal(original.results.filter(x=>x.pasture).length,4);
assert.ok(candidate.results.every(x=>x.stable&&x.pasture&&x.idleRebuilds===0));
assert.equal(candidate.double,0);assert.equal(candidate.live,3);
assert.equal(candidate.alloc,28);assert.equal(candidate.dispose,25);
console.log(JSON.stringify({pin,original,candidate,scope:"historical mocked cache witness, not live fix or GPU acceptance"},null,2));
