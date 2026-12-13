
const {buildSync}=require('esbuild');
const assert=require('node:assert/strict');
const cp=require('node:path');
const root=process.cwd();
const code=buildSync({stdin:{contents:[
  "export {createGame} from './shared/create-game.ts'",
  "export {activeSites, tickQuestSites} from './shared/quest-sites.ts'",
  "export {activate, currentStep, ensureQuests} from './shared/quests.ts'",
  "export {trailRoute, navPassable} from './shared/world/path.ts'",
  "export * from './shared/world/map-walk.ts'",
  "export {createHeightContext} from './shared/terrain.ts'",
  "export {mainTarget} from './client/src/ui/panels/q1-data.ts'",
  "export {questLog} from './client/src/ui/panels/quest-log-data.ts'"
].join('\n'),resolveDir:root,loader:'ts'},
bundle:true,write:false,platform:'node',format:'cjs',target:'node24',alias:{'@shared':cp.join(root,'shared')},logLevel:'silent',define:{'import.meta.env':'{}'}}).outputFiles[0].text;
const m={exports:{}};
new Function('require','module','exports',code)(require,m,m.exports);
const f=m.exports;
const game=f.createGame({worldV:2,mapId:'moontrail',seed:42});
const g=game.state, env={events:[]};
const gate=['prologue','ch1_bridge','ch2_net'];
Object.assign(f.ensureQuests(g).done,Object.fromEntries(gate.map(x=>[x,1])));
f.activate(g,env);
assert.equal(f.currentStep(g,'ch3_shrine').step.id,'enter');
const sites=f.activeSites(g);
assert.equal(sites.length,1);
const site=sites[0];
assert.equal(site.signal,'poi:moon_grotto');
let goal=f.mainTarget(g);
assert.equal(goal.def.id,'ch3_shrine');
assert.equal(goal.step.id,'enter');
assert.deepEqual({x:goal.target.x,z:goal.target.z,radius:goal.target.radius},{x:site.x,z:site.z,radius:site.radius});
const log=f.questLog(g,{loc:'ru',nameOf:x=>x,villageName:x=>x});
assert.equal(log.active.find(e=>e.id==='ch3_shrine').target.x,site.x);
const terrain=f.createHeightContext(42,'moontrail',2);
const candidate=(deg,r)=>({x:site.x+Math.cos(deg*Math.PI/180)*r,z:site.z+Math.sin(deg*Math.PI/180)*r});
let from, points, angle;
for(let d=0;d<360;d+=15){
 const p=candidate(d,site.radius+6);
 const r=f.trailRoute(terrain,p,site,{strictPreview:true});
 if(r?.length>=2&&f.navPassable(terrain,p.x,p.z)){[from,points,angle]=[p,r,d];break;}
}
assert(from,'no valid private arrival lane');
const end=points.at(-1);
assert.deepEqual(end,{x:site.x,z:site.z});
const position=g.player.position;
const set=p=>{position.x=p.x;position.z=p.z;position.y=terrain.heightAt(p.x,p.z);};
set(from);
const show=f.mapGuideIntent(goal.target,null);
const preview=f.mapGuideRoute(null,'2|42|moontrail',show,from,(a,b)=>f.trailRoute(terrain,a,b,{strictPreview:true}));
assert.deepEqual(preview.points,points);
assert.equal(f.mapGuideWalk(g,from,show,show,true),null,'adult auto-walk must not be offered');
game.command({type:'setChildMode',on:true});
assert.deepEqual(f.mapGuideWalk(g,from,show,show,true),{x:site.x,z:site.z});
assert.equal(f.mapGuideWalk(g,from,show,show,false),null,'stale world');
assert.equal(f.mapGuideWalk(g,from,show,f.mapGuideIntent({x:site.x+60,z:site.z},null),true),null,'stale objective');
game.command({type:'questSignal',key:'poi:moon_grotto'});
assert.equal(f.currentStep(g,'ch3_shrine').step.id,'enter','spoof cannot award journey');
f.tickQuestSites(g,1,env);
assert.equal(f.currentStep(g,'ch3_shrine').step.id,'enter','outside cannot award journey');
const to=f.mapGuideWalk(g,from,show,show,true);
game.command({type:'walkTo',...to});
assert.deepEqual(g.walkTarget,{...to,t:0},'actual engine command lost map target');
let entered=0,ds=0;
for(let i=1;i<=240;i++){
 game.tick(.1);
 if(f.currentStep(g,'ch3_shrine')?.step.id==='grotto'){
  entered=i; ds=Math.hypot(position.x-site.x,position.z-site.z); break;
 }
}
assert(entered>0,'game walk never reached active site: '+JSON.stringify(g.walkTarget)+' pos='+JSON.stringify(position)+' from='+JSON.stringify(from));
assert(ds<=site.radius);
assert.equal(g.quests.flags['site-claim:ch3_shrine:enter:moon_grotto'],true);
assert.equal(f.activeSites(g).length,0,'future or completed POI leaked');
const next=f.mainTarget(g);
assert.equal(next.step.id,'grotto');
assert.equal(f.mapGuideWalk(g,position,show,f.mapGuideIntent(next.target,null),true),null,'completed target still actionable');
console.log('RECEIPT '+JSON.stringify({worldV:g.worldV, mapId:g.mapId, seed:g.seed,from,angle,site,route:points,enteredSeconds:entered*.1,arrivedDistance:ds,nextStep:next.step.id,nextTarget:next.target,
  verified:['native quest-log current target identity','strict planner route and walk command same endpoint','adult/stale map action rejected','client POI spoof/outside radius rejected','actual engine ticks moved player through radius and progressed','no future active site']}));